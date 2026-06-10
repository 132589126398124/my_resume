import './style.css';

// ==========================================================================
// STATE MANAGEMENT & CORE VALUES
// ==========================================================================
let isMuted = true; // Security policies prevent playing sound before interaction, default muted.
let currentTheme = 'office'; // 'office' or 'darkroom'
let audioCtx = null;

// DOM Elements
const viewfinderHero = document.getElementById('viewfinder-hero');
const lensRing = document.querySelector('.viewfinder-lens-ring');
const heroShutterTrigger = document.getElementById('hero-shutter-trigger');
const mainApp = document.getElementById('main-app');
const modeShutterToggle = document.getElementById('mode-shutter-toggle');
const soundToggle = document.getElementById('sound-toggle');
const shutterCurtain = document.getElementById('shutter-curtain');
const filmStripContainer = document.querySelector('.film-strip-container');
const apertureSvg = document.querySelector('.aperture-svg');
const apertureOpening = document.querySelector('.aperture-opening');
const apertureFStop = document.querySelector('.f-stop');
const apertureDepth = document.querySelector('.depth-desc');

// Lightbox Elements
const lightboxModal = document.getElementById('lightbox-modal');
const lightboxImg = document.getElementById('lightbox-img');
const lightboxCaption = document.getElementById('lightbox-caption');
const lightboxClose = document.querySelector('.lightbox-close');

// ==========================================================================
// 1. WEB AUDIO API SYNTHESIZER FOR SHUTTER SOUNDS
// ==========================================================================
function initAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

// Generate an analog camera mechanical shutter sound ("Ch-click")
function playShutterSound() {
  if (isMuted) return;
  initAudio();
  
  const now = audioCtx.currentTime;

  // Sound 1: Shutter Blade Click (High frequency transient tick)
  const clickOsc = audioCtx.createOscillator();
  const clickGain = audioCtx.createGain();
  clickOsc.type = 'triangle';
  clickOsc.frequency.setValueAtTime(1000, now);
  clickOsc.frequency.exponentialRampToValueAtTime(100, now + 0.04);
  
  clickGain.gain.setValueAtTime(0.3, now);
  clickGain.gain.exponentialRampToValueAtTime(0.01, now + 0.04);

  clickOsc.connect(clickGain);
  clickGain.connect(audioCtx.destination);

  // Sound 2: Mechanical Metallic Ring (Spring / Gear noise)
  const noiseOsc = audioCtx.createOscillator();
  const noiseGain = audioCtx.createGain();
  noiseOsc.type = 'sawtooth';
  noiseOsc.frequency.setValueAtTime(220, now);
  noiseOsc.frequency.linearRampToValueAtTime(440, now + 0.08);

  noiseGain.gain.setValueAtTime(0.1, now);
  noiseGain.gain.exponentialRampToValueAtTime(0.01, now + 0.08);

  noiseOsc.connect(noiseGain);
  noiseGain.connect(audioCtx.destination);

  // Sound 3: Secondary Curtain Shutter Release (Delayed by 80ms)
  const delayedOsc = audioCtx.createOscillator();
  const delayedGain = audioCtx.createGain();
  delayedOsc.type = 'triangle';
  delayedOsc.frequency.setValueAtTime(800, now + 0.08);
  delayedOsc.frequency.exponentialRampToValueAtTime(80, now + 0.12);

  delayedGain.gain.setValueAtTime(0.25, now + 0.08);
  delayedGain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);

  delayedOsc.connect(delayedGain);
  delayedGain.connect(audioCtx.destination);

  // Start all oscillators
  clickOsc.start(now);
  clickOsc.stop(now + 0.05);

  noiseOsc.start(now);
  noiseOsc.stop(now + 0.09);

  delayedOsc.start(now + 0.08);
  delayedOsc.stop(now + 0.13);
}

// Sound Toggle Control
soundToggle.addEventListener('click', () => {
  isMuted = !isMuted;
  if (!isMuted) {
    initAudio();
    soundToggle.innerHTML = '<i class="fa-solid fa-volume-high"></i>';
    soundToggle.style.color = 'var(--accent-color)';
    soundToggle.style.borderColor = 'var(--accent-color)';
  } else {
    soundToggle.innerHTML = '<i class="fa-solid fa-volume-xmark"></i>';
    soundToggle.style.color = 'var(--text-color)';
    soundToggle.style.borderColor = 'var(--border-color)';
  }
});

// ==========================================================================
// 2. VIEWFINDER HERO INTERACTION
// ==========================================================================
// Parallax 3D tilt tracking for lens ring
window.addEventListener('mousemove', (e) => {
  if (viewfinderHero.classList.contains('shutter-released')) return;
  
  const xAxis = (window.innerWidth / 2 - e.pageX) / 25;
  const yAxis = (window.innerHeight / 2 - e.pageY) / 25;
  
  lensRing.style.transform = `rotateY(${xAxis}deg) rotateX(${yAxis}deg) translate3d(${-xAxis * 0.5}px, ${-yAxis * 0.5}px, 0)`;
});

// Hero Landing Trigger Shutter
heroShutterTrigger.addEventListener('click', () => {
  // Try to resume Audio Context (requires user interaction)
  initAudio();
  playShutterSound();
  
  // Snap Shutter blades shut
  shutterCurtain.classList.add('snapping');
  
  setTimeout(() => {
    // Reveal application under curtain
    viewfinderHero.classList.add('shutter-released');
    mainApp.classList.remove('hidden');
    
    // Re-trigger skill animation reset
    triggerSkillBars();
  }, 300);
  
  setTimeout(() => {
    // Open Shutter blades back
    shutterCurtain.classList.remove('snapping');
    
    // Completely detach hero from DOM flow
    setTimeout(() => {
      viewfinderHero.classList.add('hidden');
    }, 1000);
  }, 600);
});

// ==========================================================================
// 3. THEME DUAL EXPOSURE MODE TOGGLE (Office vs Darkroom)
// ==========================================================================
function toggleTheme() {
  playShutterSound();
  
  // Snap Shutter blades shut
  shutterCurtain.classList.add('snapping');
  
  setTimeout(() => {
    // Swap theme state at the dark moment (0.3s)
    if (currentTheme === 'office') {
      currentTheme = 'darkroom';
      document.body.classList.remove('office-mode');
      document.body.classList.add('darkroom-mode');
      
      document.querySelector('.office-label').classList.remove('active');
      document.querySelector('.darkroom-label').classList.add('active');
      
      // Change Aperture visualizer to wide open f/1.4 (represents shallow focus of photography)
      if (apertureSvg && apertureOpening) {
        apertureSvg.style.transform = 'rotate(-90deg)';
        apertureOpening.setAttribute('r', '75');
        apertureFStop.textContent = 'f / 1.4';
        apertureDepth.textContent = 'Shallow Depth';
      }
    } else {
      currentTheme = 'office';
      document.body.classList.remove('darkroom-mode');
      document.body.classList.add('office-mode');
      
      document.querySelector('.darkroom-label').classList.remove('active');
      document.querySelector('.office-label').classList.add('active');
      
      // Change Aperture visualizer to closed down f/8 (represents deep focus of data/strategy)
      if (apertureSvg && apertureOpening) {
        apertureSvg.style.transform = 'rotate(45deg)';
        apertureOpening.setAttribute('r', '30');
        apertureFStop.textContent = 'f / 8.0';
        apertureDepth.textContent = 'Deep Focus';
      }
    }
  }, 300);
  
  setTimeout(() => {
    // Open Shutter blades back
    shutterCurtain.classList.remove('snapping');
  }, 600);
}

modeShutterToggle.addEventListener('click', toggleTheme);

// ==========================================================================
// 4. SMOOTH HORIZONTAL NAVIGATION (Wheel, Drag & Pagination)
// ==========================================================================
let currentFrameIndex = 0;
const totalFrames = 6;

// Check if standard horizontal view is active (desktop width)
function isHorizontalMode() {
  return window.innerWidth > 768;
}

// Programmatic smooth scroll to frame
function scrollToFrame(index) {
  if (index < 0) index = 0;
  if (index >= totalFrames) index = totalFrames - 1;
  
  currentFrameIndex = index;
  
  filmStripContainer.scrollTo({
    left: index * window.innerWidth,
    behavior: 'smooth'
  });
  
  updateNavUI(index);
}

// Sync navigation buttons & active pagination dots
function updateNavUI(index) {
  // Update pagination dots active state
  document.querySelectorAll('.pagination-dot').forEach((dot, idx) => {
    dot.classList.toggle('active', idx === index);
  });
  
  // Update arrows visibility
  const leftArrow = document.getElementById('nav-arrow-left');
  const rightArrow = document.getElementById('nav-arrow-right');
  
  leftArrow.classList.toggle('hidden', index === 0);
  rightArrow.classList.toggle('hidden', index === totalFrames - 1);
}

// Navigation Arrows Event Listeners
document.getElementById('nav-arrow-left').addEventListener('click', () => {
  scrollToFrame(currentFrameIndex - 1);
});

document.getElementById('nav-arrow-right').addEventListener('click', () => {
  scrollToFrame(currentFrameIndex + 1);
});

// Pagination Dots Event Listeners
document.querySelectorAll('.pagination-dot').forEach(dot => {
  dot.addEventListener('click', () => {
    const targetIdx = parseInt(dot.getAttribute('data-index'), 10);
    scrollToFrame(targetIdx);
  });
});

// Sync state on manual/touch scrolling
filmStripContainer.addEventListener('scroll', () => {
  if (isDown) return; // Ignore updates during drag-scroll to prevent snapping interference
  
  const scrollLeft = filmStripContainer.scrollLeft;
  const width = window.innerWidth;
  const index = Math.round(scrollLeft / width);
  
  if (index >= 0 && index < totalFrames && index !== currentFrameIndex) {
    currentFrameIndex = index;
    updateNavUI(index);
  }
});

// Debounced Frame-by-Frame Wheel Scroll (Prevents snap bouncing back)
let lastWheelTime = 0;
const wheelCooldown = 600; // ms

filmStripContainer.addEventListener('wheel', (e) => {
  if (!isHorizontalMode()) return;
  
  e.preventDefault();
  
  const now = Date.now();
  if (now - lastWheelTime < wheelCooldown) return;
  
  if (Math.abs(e.deltaY) > 10) {
    lastWheelTime = now;
    if (e.deltaY > 0) {
      scrollToFrame(currentFrameIndex + 1);
    } else {
      scrollToFrame(currentFrameIndex - 1);
    }
  }
}, { passive: false });

// Mouse Drag-to-Scroll (Horizontal swipe/drag)
let isDown = false;
let startX;
let scrollLeftVal;
let dragRAF = null;

filmStripContainer.addEventListener('mousedown', (e) => {
  if (!isHorizontalMode()) return;
  // Ignore clicks on interactive components
  if (e.target.closest('button') || e.target.closest('a') || e.target.closest('input') || e.target.closest('textarea') || e.target.closest('.photo-paper')) return;
  
  isDown = true;
  filmStripContainer.classList.add('dragging');
  startX = e.pageX - filmStripContainer.offsetLeft;
  scrollLeftVal = filmStripContainer.scrollLeft;
  
  // Clear any existing text selection immediately
  window.getSelection().removeAllRanges();
});

filmStripContainer.addEventListener('mouseleave', () => {
  if (!isDown) return;
  isDown = false;
  filmStripContainer.classList.remove('dragging');
  if (dragRAF) cancelAnimationFrame(dragRAF);
  snapToNearestFrame();
});

filmStripContainer.addEventListener('mouseup', () => {
  if (!isDown) return;
  isDown = false;
  filmStripContainer.classList.remove('dragging');
  if (dragRAF) cancelAnimationFrame(dragRAF);
  snapToNearestFrame();
});

filmStripContainer.addEventListener('mousemove', (e) => {
  if (!isDown) return;
  e.preventDefault();
  
  // Clean text selections in case browser forces it
  window.getSelection().removeAllRanges();
  
  const x = e.pageX - filmStripContainer.offsetLeft;
  const walk = (x - startX) * 1.6; // Slightly higher multiplier for responsive drag feel
  
  if (dragRAF) cancelAnimationFrame(dragRAF);
  dragRAF = requestAnimationFrame(() => {
    filmStripContainer.scrollLeft = scrollLeftVal - walk;
  });
});

function snapToNearestFrame() {
  const scrollLeft = filmStripContainer.scrollLeft;
  const width = window.innerWidth;
  const index = Math.round(scrollLeft / width);
  scrollToFrame(index);
}

// ==========================================================================
// 5. INTERSECTION OBSERVER FOR SKILLS GAUGE ANIMATION
// ==========================================================================
const skillBars = document.querySelectorAll('.skill-bar-inner');

function triggerSkillBars() {
  skillBars.forEach(bar => {
    const targetPercent = bar.getAttribute('style').match(/--percent:\s*(\d+)%/)[1];
    bar.style.width = `${targetPercent}%`;
  });
}

function resetSkillBars() {
  skillBars.forEach(bar => {
    bar.style.width = '0%';
  });
}

// Observer triggers when skills frame enters viewport
const skillsFrame = document.getElementById('frame-skills');
const observerOptions = {
  root: filmStripContainer,
  threshold: 0.4
};

const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      triggerSkillBars();
    } else {
      resetSkillBars();
    }
  });
}, observerOptions);

if (skillsFrame) {
  observer.observe(skillsFrame);
}

// ==========================================================================
// 6. PHOTO GALLERY LIGHTBOX MODAL
// ==========================================================================
const galleryItems = document.querySelectorAll('.photo-paper');

galleryItems.forEach(item => {
  item.addEventListener('click', () => {
    const img = item.querySelector('.film-photo');
    lightboxImg.src = img.src;
    lightboxCaption.innerHTML = ''; // Exclude caption as requested by the user
    lightboxModal.classList.add('active');
  });
});

lightboxClose.addEventListener('click', () => {
  lightboxModal.classList.remove('active');
});

lightboxModal.addEventListener('click', (e) => {
  if (e.target === lightboxModal) {
    lightboxModal.classList.remove('active');
  }
});
