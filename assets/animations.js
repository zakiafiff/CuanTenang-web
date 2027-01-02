/* CuanTenang - Animation Controller */
(function() {
  'use strict';

  // ========== INTERSECTION OBSERVER FOR SCROLL ANIMATIONS ==========
  
  function initScrollReveal() {
    const options = {
      root: null,
      threshold: 0.15,
      rootMargin: '0px 0px -50px 0px'
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed');
          // Optional: unobserve after reveal untuk performa
          observer.unobserve(entry.target);
        }
      });
    }, options);

    // Observe semua elemen dengan class scroll-reveal
    const scrollElements = document.querySelectorAll(
      '.scroll-reveal, .scroll-reveal-left, .scroll-reveal-right, .scroll-reveal-scale'
    );
    
    scrollElements.forEach((el) => observer.observe(el));
  }

  // ========== STAGGERED ANIMATIONS ==========
  
  function initStaggeredAnimations() {
    const groups = document.querySelectorAll('[data-stagger]');
    
    groups.forEach((group) => {
      const items = group.children;
      Array.from(items).forEach((item, index) => {
        item.style.animationDelay = `${index * 0.1}s`;
        item.classList.add('animate-slide-up');
      });
    });
  }

  // ========== PROGRESS BAR ANIMATIONS ==========
  
  function animateProgressBars() {
    const progressBars = document.querySelectorAll('[data-progress]');
    
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const bar = entry.target;
          const width = bar.getAttribute('data-progress');
          bar.style.width = '0%';
          
          // Animate ke width target
          setTimeout(() => {
            bar.style.transition = 'width 1.5s cubic-bezier(0.4, 0, 0.2, 1)';
            bar.style.width = width;
          }, 100);
          
          observer.unobserve(bar);
        }
      });
    }, { threshold: 0.5 });
    
    progressBars.forEach((bar) => observer.observe(bar));
  }

  // ========== NUMBER COUNTER ANIMATION ==========
  
  function animateNumbers() {
    const numbers = document.querySelectorAll('[data-count]');
    
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const element = entry.target;
          const target = parseFloat(element.getAttribute('data-count'));
          const duration = 2000; // 2 detik
          const start = 0;
          const increment = target / (duration / 16); // 60fps
          let current = start;
          
          const timer = setInterval(() => {
            current += increment;
            if (current >= target) {
              element.textContent = formatNumber(target);
              clearInterval(timer);
            } else {
              element.textContent = formatNumber(Math.floor(current));
            }
          }, 16);
          
          observer.unobserve(element);
        }
      });
    }, { threshold: 0.5 });
    
    numbers.forEach((num) => observer.observe(num));
  }

  function formatNumber(num) {
    return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  // ========== RIPPLE EFFECT ON BUTTONS ==========
  
  function initRippleEffect() {
    const buttons = document.querySelectorAll('button, a[href]');
    
    buttons.forEach((button) => {
      button.addEventListener('click', function(e) {
        // Skip jika button sudah disabled
        if (this.disabled) return;
        
        const ripple = document.createElement('span');
        const rect = this.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height);
        const x = e.clientX - rect.left - size / 2;
        const y = e.clientY - rect.top - size / 2;
        
        ripple.style.width = ripple.style.height = size + 'px';
        ripple.style.left = x + 'px';
        ripple.style.top = y + 'px';
        ripple.classList.add('ripple-effect');
        
        // Remove ripple lama jika ada
        const oldRipple = this.querySelector('.ripple-effect');
        if (oldRipple) {
          oldRipple.remove();
        }
        
        this.appendChild(ripple);
        
        // Hapus setelah animasi selesai
        setTimeout(() => {
          ripple.remove();
        }, 600);
      });
    });
  }

  // Style untuk ripple effect
  const rippleStyle = document.createElement('style');
  rippleStyle.textContent = `
    .ripple-effect {
      position: absolute;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.5);
      pointer-events: none;
      transform: scale(0);
      animation: ripple-animation 0.6s ease-out;
    }
    
    @keyframes ripple-animation {
      to {
        transform: scale(2);
        opacity: 0;
      }
    }
  `;
  document.head.appendChild(rippleStyle);

  // ========== SMOOTH SCROLL ==========
  
  function initSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
      anchor.addEventListener('click', function(e) {
        const href = this.getAttribute('href');
        if (href === '#') return;
        
        const target = document.querySelector(href);
        if (target) {
          e.preventDefault();
          target.scrollIntoView({
            behavior: 'smooth',
            block: 'start'
          });
        }
      });
    });
  }

  // ========== PARALLAX EFFECT (subtle) ==========
  
  function initParallax() {
    const parallaxElements = document.querySelectorAll('[data-parallax]');
    
    if (parallaxElements.length === 0) return;
    
    window.addEventListener('scroll', () => {
      const scrolled = window.pageYOffset;
      
      parallaxElements.forEach((element) => {
        const speed = element.getAttribute('data-parallax') || 0.5;
        const yPos = -(scrolled * speed);
        element.style.transform = `translateY(${yPos}px)`;
      });
    });
  }

  // ========== LOADING ANIMATION ==========
  
  function hideLoader() {
    const loader = document.querySelector('[data-loader]');
    if (loader) {
      loader.classList.add('fade-out');
      setTimeout(() => {
        loader.remove();
      }, 300);
    }
  }

  // ========== INITIALIZE ALL ==========
  
  function init() {
    // Check if user prefers reduced motion
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    
    if (prefersReducedMotion) {
      // Skip animations untuk accessibility
      document.documentElement.style.setProperty('--animation-duration', '0.01ms');
      return;
    }

    // Initialize semua animasi
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => {
        initScrollReveal();
        initStaggeredAnimations();
        animateProgressBars();
        animateNumbers();
        initRippleEffect();
        initSmoothScroll();
        initParallax();
        
        // Hide loader setelah semua ready
        setTimeout(hideLoader, 500);
      });
    } else {
      initScrollReveal();
      initStaggeredAnimations();
      animateProgressBars();
      animateNumbers();
      initRippleEffect();
      initSmoothScroll();
      initParallax();
      setTimeout(hideLoader, 500);
    }
  }

  // Start!
  init();

  // Export untuk keperluan testing
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      initScrollReveal,
      initStaggeredAnimations,
      animateProgressBars,
      animateNumbers
    };
  }
})();
