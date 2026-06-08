/* Celestial Theme — Main JavaScript */

document.addEventListener('DOMContentLoaded', function () {
  /* ============================================
     Mobile Drawer
     ============================================ */
  var menuToggle = document.querySelector('.site-header__menu-toggle');
  var drawer = document.querySelector('.drawer');
  var overlay = document.querySelector('.drawer-overlay');
  var closeBtn = document.querySelector('.drawer__close');

  function openDrawer() {
    drawer.classList.add('is-open');
    overlay.classList.add('is-visible');
    menuToggle.setAttribute('aria-expanded', 'true');
    drawer.removeAttribute('inert');
    drawer.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    if (closeBtn) closeBtn.focus();
  }

  function closeDrawer() {
    drawer.classList.remove('is-open');
    overlay.classList.remove('is-visible');
    menuToggle.setAttribute('aria-expanded', 'false');
    drawer.setAttribute('inert', '');
    drawer.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    menuToggle.focus();
  }

  if (menuToggle && drawer) {
    menuToggle.addEventListener('click', openDrawer);
    if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
    if (overlay) overlay.addEventListener('click', closeDrawer);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && drawer.classList.contains('is-open')) closeDrawer();
    });

    // Keep focus inside the drawer while it is open
    drawer.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var focusables = drawer.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
      if (!focusables.length) return;
      var first = focusables[0];
      var last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
  }

  /* ============================================
     Product Image Carousel
     ============================================ */
  document.querySelectorAll('[data-gallery]').forEach(function (gallery) {
    var slidesEl = gallery.querySelector('[data-slides]');
    var slides = Array.prototype.slice.call(gallery.querySelectorAll('[data-slide]'));
    var dots = gallery.querySelectorAll('[data-dot]');
    var prev = gallery.querySelector('[data-prev]');
    var next = gallery.querySelector('[data-next]');
    if (!slidesEl || slides.length < 2) return;

    function centerOf(slide) {
      return slide.offsetLeft + slide.offsetWidth / 2;
    }

    // Index whose centre is closest to the viewport centre
    function currentIndex() {
      var mid = slidesEl.scrollLeft + slidesEl.clientWidth / 2;
      var best = 0;
      var bestDist = Infinity;
      slides.forEach(function (s, i) {
        var d = Math.abs(centerOf(s) - mid);
        if (d < bestDist) { bestDist = d; best = i; }
      });
      return best;
    }

    function goTo(i) {
      var idx = Math.max(0, Math.min(slides.length - 1, i));
      var target = centerOf(slides[idx]) - slidesEl.clientWidth / 2;
      var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      slidesEl.scrollTo({ left: target, behavior: reduce ? 'auto' : 'smooth' });
    }

    function setActive(i) {
      dots.forEach(function (d, di) { d.classList.toggle('is-active', di === i); });
      slides.forEach(function (s, si) { s.classList.toggle('is-active', si === i); });
    }

    if (prev) prev.addEventListener('click', function () { goTo(currentIndex() - 1); });
    if (next) next.addEventListener('click', function () { goTo(currentIndex() + 1); });

    dots.forEach(function (dot, di) {
      dot.addEventListener('click', function () { goTo(di); });
    });

    var ticking = false;
    slidesEl.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        setActive(currentIndex());
        ticking = false;
      });
    });

    setActive(currentIndex());
  });

  /* ============================================
     AJAX Cart
     ============================================ */
  var cartContainer = document.querySelector('[data-cart-container]');

  if (cartContainer) {

    function cartFetch(url, body) {
      return fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify(body)
      }).then(function(r) { return r.json(); });
    }

    function setItemLoading(lineIndex, active) {
      var item = cartContainer.querySelector('[data-cart-item][data-line-index="' + lineIndex + '"]');
      if (!item) return;
      var overlay = item.querySelector('[data-item-loading]');
      if (overlay) {
        overlay.classList.toggle('is-active', active);
        overlay.setAttribute('aria-hidden', String(!active));
      }
    }

    function formatMoney(cents) {
      return '$' + (cents / 100).toFixed(2);
    }

    function updateHeaderCartCount(count) {
      var badge = document.querySelector('[data-cart-count]');
      if (badge) badge.textContent = count;
    }

    function updateQuantity(lineIndex, newQuantity) {
      setItemLoading(lineIndex, true);

      cartFetch('/cart/change.js', { line: lineIndex, quantity: newQuantity })
        .then(function(cart) {
          if (newQuantity === 0) {
            window.location.reload();
            return;
          }

          var item = cartContainer.querySelector('[data-cart-item][data-line-index="' + lineIndex + '"]');
          if (item) {
            var cartItem = cart.items[lineIndex - 1];
            var linePriceEl = item.querySelector('[data-line-price]');
            if (linePriceEl && cartItem) {
              linePriceEl.textContent = formatMoney(cartItem.line_price);
            }
            var input = item.querySelector('.cart__quantity-input');
            if (input && cartItem) {
              input.value = cartItem.quantity;
            }
          }

          var subtotalEl = cartContainer.querySelector('[data-cart-subtotal]');
          if (subtotalEl) {
            subtotalEl.textContent = formatMoney(cart.total_price);
          }

          updateHeaderCartCount(cart.item_count);
          setItemLoading(lineIndex, false);
        })
        .catch(function() {
          setItemLoading(lineIndex, false);
          window.location.reload();
        });
    }

    cartContainer.addEventListener('click', function(e) {
      var qtyBtn = e.target.closest('.cart__quantity-btn');
      if (qtyBtn) {
        e.preventDefault();
        var lineIndex = parseInt(qtyBtn.dataset.lineIndex, 10);
        var input = qtyBtn.parentElement.querySelector('.cart__quantity-input');
        if (!input) return;
        var current = parseInt(input.value, 10) || 1;
        var newQty;
        if (qtyBtn.dataset.action === 'increase') {
          newQty = current + 1;
        } else {
          newQty = Math.max(0, current - 1);
        }
        input.value = newQty;
        updateQuantity(lineIndex, newQty);
        return;
      }

      var removeBtn = e.target.closest('[data-remove-item]');
      if (removeBtn) {
        e.preventDefault();
        var removeIndex = parseInt(removeBtn.dataset.lineIndex, 10);
        updateQuantity(removeIndex, 0);
        return;
      }
    });

    cartContainer.addEventListener('change', function(e) {
      if (e.target.matches('.cart__quantity-input')) {
        var lineIndex = parseInt(e.target.dataset.lineIndex, 10);
        var newQty = Math.max(0, parseInt(e.target.value, 10) || 0);
        updateQuantity(lineIndex, newQty);
      }
    });

    var noteTextarea = cartContainer.querySelector('#cart-note');
    if (noteTextarea) {
      var noteTimeout;
      noteTextarea.addEventListener('input', function() {
        clearTimeout(noteTimeout);
        noteTimeout = setTimeout(function() {
          fetch('/cart/update.js', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ note: noteTextarea.value })
          });
        }, 500);
      });
    }
  }

  /* ============================================
     Bagman Swing Animation — Add to Cart (hover)
     ============================================ */
  var bagWrapper = document.querySelector('.product__add-to-cart-wrapper');
  var bagAnim = document.querySelector('.product__bagman .bagman-bag animateTransform');

  if (bagWrapper && bagAnim) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      bagAnim.setAttribute('dur', '0s');
      bagAnim.setAttribute('values', '0 190 145;0 190 145;0 190 145;0 190 145;0 190 145');
    }

    bagWrapper.addEventListener('mouseenter', function () {
      bagAnim.setAttribute('values', '-12 190 145;0 190 145;12 190 145;0 190 145;-12 190 145');
      bagAnim.setAttribute('dur', '1.2s');
    });

    bagWrapper.addEventListener('mouseleave', function () {
      bagAnim.setAttribute('values', '-6 190 145;0 190 145;6 190 145;0 190 145;-6 190 145');
      bagAnim.setAttribute('dur', '2.5s');
    });
  }

  /* ============================================
     Bagman Swing Animation — Header mascot (hover)
     ============================================ */
  var headerMascot = document.querySelector('.site-header__mascot');
  var headerBagAnim = headerMascot ? headerMascot.querySelector('.bagman-bag animateTransform') : null;

  if (headerMascot && headerBagAnim) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      headerBagAnim.setAttribute('dur', '0s');
      headerBagAnim.setAttribute('values', '0 190 145;0 190 145;0 190 145;0 190 145;0 190 145');
    }

    headerMascot.addEventListener('mouseenter', function () {
      headerBagAnim.setAttribute('values', '-12 190 145;0 190 145;12 190 145;0 190 145;-12 190 145');
      headerBagAnim.setAttribute('dur', '1.2s');
    });

    headerMascot.addEventListener('mouseleave', function () {
      headerBagAnim.setAttribute('values', '-6 190 145;0 190 145;6 190 145;0 190 145;-6 190 145');
      headerBagAnim.setAttribute('dur', '2.5s');
    });
  }

  /* ============================================
     Product Accordions
     ============================================ */
  document.querySelectorAll('.accordion__trigger').forEach(function(trigger) {
    trigger.addEventListener('click', function() {
      var expanded = this.getAttribute('aria-expanded') === 'true';
      this.setAttribute('aria-expanded', String(!expanded));
      var content = document.getElementById(this.getAttribute('aria-controls'));
      if (content) {
        content.hidden = expanded;
      }
    });
  });

  /* ============================================
     Product Variant Buttons
     ============================================ */
  var variantInput = document.querySelector('[data-variant-input]');
  var variantDataEl = document.querySelector('[data-product-variants]');

  if (variantInput && variantDataEl) {
    var variants = JSON.parse(variantDataEl.textContent);

    document.querySelectorAll('.product__variant-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var siblings = this.closest('.product__option-values').querySelectorAll('.product__variant-btn');
        siblings.forEach(function(s) { s.classList.remove('is-active'); });
        this.classList.add('is-active');

        var selectedOptions = [];
        document.querySelectorAll('.product__option').forEach(function(optionGroup) {
          var activeBtn = optionGroup.querySelector('.product__variant-btn.is-active');
          if (activeBtn) {
            selectedOptions.push(activeBtn.dataset.value);
          }
        });

        var matchedVariant = variants.find(function(v) {
          return v.options.every(function(opt, i) {
            return opt === selectedOptions[i];
          });
        });

        if (matchedVariant) {
          variantInput.value = matchedVariant.id;

          var priceEl = document.querySelector('.product__price-current');
          if (priceEl) {
            var currency = priceEl.dataset.currency || 'USD';
            var formatted = (matchedVariant.price / 100).toLocaleString('en-US', {
              style: 'currency',
              currency: currency,
              minimumFractionDigits: 0
            });
            priceEl.textContent = formatted + ' ' + currency;
          }

          var addBtn = document.querySelector('.product__add-to-cart');
          if (addBtn) {
            addBtn.disabled = !matchedVariant.available;
            addBtn.textContent = matchedVariant.available ? 'ADD TO CART' : 'SOLD OUT';
          }
        }
      });
    });
  }
});
