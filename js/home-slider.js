/* Homepage hero: images slide leftward on a timer; clicking the image
   pauses (click again to resume). Circular thumbnails on the left and
   right show the previous and next image and jump to them.
   Also turns the transparent header solid once the page scrolls. */
(function () {
    'use strict';

    var INTERVAL = 4500;

    function initHeader() {
        var bar = document.getElementById('topbar');
        if (!bar) return;
        function update() {
            bar.classList.toggle('is-scrolled', window.pageYOffset > 60);
        }
        window.addEventListener('scroll', update, { passive: true });
        update();
    }

    function initSlider() {
        var root = document.getElementById('slidernew');
        var track = document.getElementById('slidernewhold');
        if (!root || !track) return;

        var slides = Array.prototype.slice.call(track.querySelectorAll('img'));
        var count = slides.length;
        if (count < 2) return;

        slides.forEach(function (img, i) {
            img.alt = img.alt || 'Flotation Systems aluminum boat dock ' + (i + 1);
            img.draggable = false;
        });

        // Clone the first slide onto the end so sliding left wraps seamlessly.
        var clone = slides[0].cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        track.appendChild(clone);

        var index = 0;       // position in the track (0..count, count = clone)
        var paused = false;
        var timer = null;
        var busy = false;

        root.setAttribute('tabindex', '0');
        root.setAttribute('role', 'region');
        root.setAttribute('aria-roledescription', 'carousel');
        root.setAttribute('aria-label', 'Boat dock photos. Click or press Space to pause.');

        function makeThumb(cls, label) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'slide-thumb ' + cls;
            b.setAttribute('aria-label', label);
            root.appendChild(b);
            return b;
        }
        var prevThumb = makeThumb('prev', 'Previous image');
        var nextThumb = makeThumb('next', 'Next image');

        var status = document.createElement('div');
        status.className = 'slide-status';
        status.setAttribute('aria-hidden', 'true');
        root.appendChild(status);

        var tag = document.createElement('div');
        tag.className = 'slide-paused-tag';
        tag.textContent = 'Paused – click to resume';
        root.appendChild(tag);

        function real(i) { return ((i % count) + count) % count; }

        function updateThumbs() {
            var cur = real(index);
            prevThumb.style.backgroundImage = 'url("' + slides[real(cur - 1)].getAttribute('src') + '")';
            nextThumb.style.backgroundImage = 'url("' + slides[real(cur + 1)].getAttribute('src') + '")';
        }

        function setPos(i, animate) {
            track.classList.toggle('no-anim', !animate);
            track.style.transform = 'translateX(' + (-i * 100) + '%)';
            if (!animate) void track.offsetWidth; // flush so the next move animates
            index = i;
        }

        var settleTimer;
        function settle() {
            clearTimeout(settleTimer);
            if (index === count) setPos(0, false);
            busy = false;
        }
        track.addEventListener('transitionend', function (e) {
            if (e.target === track) settle();
        });

        function goNext() {
            if (busy) return;
            busy = true;
            setPos(index + 1, true);
            settleTimer = setTimeout(settle, 1200); // in case transitionend never fires
            updateThumbs();
        }

        function goPrev() {
            if (busy) return;
            busy = true;
            if (index === 0) setPos(count, false);
            setPos(index - 1, true);
            settleTimer = setTimeout(settle, 1200);
            updateThumbs();
        }

        function stop() { clearInterval(timer); timer = null; }
        function start() {
            stop();
            if (!paused) timer = setInterval(goNext, INTERVAL);
        }

        var statusTimer;
        function flashStatus() {
            status.textContent = paused ? '❚❚' : '▶';
            status.classList.add('show');
            clearTimeout(statusTimer);
            statusTimer = setTimeout(function () { status.classList.remove('show'); }, 700);
        }

        function togglePause() {
            paused = !paused;
            root.classList.toggle('is-paused', paused);
            flashStatus();
            start();
        }

        root.addEventListener('click', function (e) {
            if (e.target.closest && e.target.closest('.slide-thumb')) return;
            togglePause();
        });
        root.addEventListener('keydown', function (e) {
            if (e.target !== root) return;
            if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); togglePause(); }
            else if (e.key === 'ArrowRight') { goNext(); start(); }
            else if (e.key === 'ArrowLeft') { goPrev(); start(); }
        });
        prevThumb.addEventListener('click', function () { goPrev(); start(); });
        nextThumb.addEventListener('click', function () { goNext(); start(); });

        // Don't burn through slides while the tab is hidden.
        document.addEventListener('visibilitychange', function () {
            if (document.hidden) stop(); else start();
        });

        setPos(0, false);
        updateThumbs();
        start();
    }

    function init() { initHeader(); initSlider(); }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
