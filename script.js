const root = document.documentElement;
root.classList.add('js');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

const homePage = location.pathname.endsWith('/') || location.pathname.endsWith('/index.html');
if (homePage) root.classList.add('on-photo');

try {
    if (homePage && !location.hash && !reducedMotion.matches && !sessionStorage.getItem('maa-intro')) {
        root.classList.add('intro-loading');
        sessionStorage.setItem('maa-intro', 'seen');
    }
} catch {
    // The site is still usable when session storage is unavailable.
}

try {
    if (localStorage.getItem('theme') === 'light') root.dataset.theme = 'light';
} catch {
    // Storage is optional, including when opening a local copy.
}

function configureTheme() {
    const toggles = document.querySelectorAll('.theme-toggle');
    const browserBar = document.querySelector('meta[name="theme-color"]');
    let transition;
    let selected = root.dataset.theme === 'dark' ? 'dark' : 'light';
    function update() {
        const dark = root.dataset.theme === 'dark';
        for (const toggle of toggles) {
            toggle.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
        }
        browserBar.content = dark ? '#0a0a0a' : '#f5f5f4';
    }
    update();
    for (const toggle of toggles) toggle.addEventListener('click', () => {
        selected = selected === 'dark' ? 'light' : 'dark';
        const next = selected;
        const apply = () => {
            root.dataset.theme = next;
            update();
        };
        if (transition) transition.skipTransition();
        if (!reducedMotion.matches && document.startViewTransition) {
            transition = document.startViewTransition(apply);
        } else apply();
        try {
            localStorage.setItem('theme', next);
        } catch {
            // The current page still follows the selected theme.
        }
    });
}

function configureNavigation() {
    const header = document.querySelector('.site-head');
    const button = document.getElementById('menu-icon');
    const menu = document.getElementById('menu');

    function showMenu(open) {
        button.setAttribute('aria-expanded', String(open));
        menu.classList.toggle('open', open);
        root.classList.toggle('menu-open', open);
    }

    button.addEventListener('click', () => {
        const open = !menu.classList.contains('open');
        showMenu(open);
        if (open) menu.querySelector('a').focus({ focusVisible: false });
    });
    header.addEventListener('click', event => {
        if (event.target.closest('a')) showMenu(false);
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && menu.classList.contains('open')) {
            showMenu(false);
            button.focus();
        }
    });
    for (const event of ['focusin', 'pointerdown']) {
        document.addEventListener(event, e => {
            if (menu.classList.contains('open') && !header.contains(e.target)) showMenu(false);
        });
    }
    matchMedia('(max-width: 62rem)').addEventListener('change', () => showMenu(false));

    // On wide screens the menu steps aside while the page moves.
    let still = 0;
    window.addEventListener('scroll', () => {
        root.classList.add('moving');
        clearTimeout(still);
        still = setTimeout(() => root.classList.remove('moving'), 260);
    }, { passive: true });

    const photo = document.querySelector('.hero');
    const entries = Array.from(menu.querySelectorAll('a'), link => ({
        link, section: document.getElementById(link.dataset.at ?? link.hash.slice(1))
    })).filter(entry => entry.section);
    onScroll(() => {
        root.classList.toggle('scrolled', window.scrollY > 24);
        if (!photo) return;
        root.classList.toggle('on-photo', photo.getBoundingClientRect().bottom > 48);
        const current = sectionAt(entries.map(entry => entry.section), window.scrollY);
        for (const { link, section } of entries) {
            const here = section === current;
            link.classList.toggle('current', here);
            // Projects and My CV open another page, so only the line under them shows the place.
            if (here && link.hash) link.setAttribute('aria-current', 'location');
            else link.removeAttribute('aria-current');
        }
    });
}

/* Run once now, then once a frame while the page scrolls or changes size. */
function onScroll(update) {
    let waiting = false;
    const run = () => { waiting = false; update(); };
    const ask = () => {
        if (!waiting) requestAnimationFrame(run);
        waiting = true;
    };
    window.addEventListener('scroll', ask, { passive: true });
    window.addEventListener('resize', ask);
    new ResizeObserver(ask).observe(document.querySelector('main'));
    update();
}

const scrollRange = () => Math.max(1, root.scrollHeight - window.innerHeight);

/* The section a reader sees when the page is scrolled to y. */
function sectionAt(sections, y) {
    if (y >= scrollRange() - 2) return sections.at(-1);
    const line = y + window.innerHeight * 0.33 - window.scrollY;
    return sections.findLast(section => section.getBoundingClientRect().top <= line) ?? sections[0];
}

/* Slide bar: a ruler for the page. Hover to see the sections, click to go there, or drag to slide. */
function configureSlideBar() {
    const stops = Array.from(document.querySelectorAll('[data-stop]'));
    if (stops.length < 2) return;
    const lines = 35;
    const lengths = [1, 0.75, 0.53, 0.38, 0.24];
    const bar = document.createElement('div');
    bar.className = 'slide-bar';
    bar.tabIndex = 0;
    bar.setAttribute('role', 'slider');
    bar.setAttribute('aria-label', 'Place on this page');
    bar.setAttribute('aria-orientation', 'vertical');
    bar.setAttribute('aria-valuemin', '0');
    bar.setAttribute('aria-valuemax', '100');
    const ticks = Array.from({ length: lines }, () => bar.appendChild(document.createElement('i')));
    const grip = bar.appendChild(document.createElement('b'));
    grip.className = 'slide-grip';
    const card = document.createElement('div');
    card.className = 'slide-card';
    card.setAttribute('aria-hidden', 'true');
    const title = card.appendChild(document.createElement('strong'));
    const note = card.appendChild(document.createElement('span'));
    document.body.append(bar, card);

    let page = 0;       // where the page is, from 0 to 1
    let pointer = null; // where the pointer is on the bar, from 0 to 1
    let wave = null;    // where the longest line is, moving towards the page or the pointer
    let frame = 0;
    let press = null;
    let offset = 0;     // from the finger to the long line, so nothing jumps when a drag begins
    let sliding = false;
    let idle = 0;

    function draw() {
        frame = 0;
        const goal = (pointer ?? page) * (lines - 1);
        wave = wave === null || reducedMotion.matches ? goal : wave + (goal - wave) * 0.28;
        if (Math.abs(goal - wave) < 0.02) wave = goal;
        else frame = requestAnimationFrame(draw);
        const now = Math.round(page * (lines - 1));
        ticks.forEach((tick, i) => {
            const away = Math.min(Math.abs(i - wave), lengths.length - 1);
            const near = Math.floor(away);
            const length = lengths[near] + ((lengths[near + 1] ?? lengths[near]) - lengths[near]) * (away - near);
            tick.style.transform = `scaleX(${length.toFixed(3)})`;
            tick.classList.toggle('now', i === now);
        });
    }
    const redraw = () => { if (!frame) frame = requestAnimationFrame(draw); };

    function describe(section, place) {
        title.textContent = section.dataset.stop;
        note.textContent = section.dataset.note;
        card.style.top = bar.getBoundingClientRect().top + place * bar.clientHeight + 'px';
    }

    function wake() {
        bar.classList.add('awake');
        clearTimeout(idle);
        idle = setTimeout(() => { if (!sliding) bar.classList.remove('awake'); }, 1600);
    }

    onScroll(() => {
        page = Math.min(1, Math.max(0, window.scrollY / scrollRange()));
        const section = sectionAt(stops, window.scrollY);
        grip.style.top = page * 100 + '%';
        bar.setAttribute('aria-valuenow', Math.round(page * 100));
        bar.setAttribute('aria-valuetext', section.dataset.stop);
        if (pointer === null && bar.matches(':focus-visible')) describe(section, page);
        redraw();
    });
    window.addEventListener('scroll', wake, { passive: true });

    const placeOf = event => {
        const box = bar.getBoundingClientRect();
        return (event.clientY - box.top) / box.height;
    };
    function hover(event) {
        pointer = Math.min(1, Math.max(0, placeOf(event) + offset));
        describe(sectionAt(stops, pointer * scrollRange()), pointer);
        bar.classList.add('open');
        redraw();
    }
    function leave() {
        pointer = press = null;
        offset = 0;
        sliding = false;
        bar.classList.remove('open');
        redraw();
        wake();
    }
    bar.addEventListener('pointerdown', event => {
        if (event.button) return;
        press = event.clientY;
        offset = event.target === grip ? page - placeOf(event) : 0;
        bar.setPointerCapture(event.pointerId);
        hover(event);
    });
    bar.addEventListener('pointermove', event => {
        hover(event);
        if (press === null) return;
        if (!sliding && Math.abs(event.clientY - press) < 4) return;
        sliding = true;
        window.scrollTo({ top: pointer * scrollRange(), behavior: 'instant' });
    });
    bar.addEventListener('pointerup', event => {
        if (press === null) return;
        if (!sliding && event.pointerType === 'mouse') goTo(sectionAt(stops, pointer * scrollRange()));
        press = null;
        offset = 0;
        sliding = false;
        if (event.pointerType !== 'mouse') leave();
    });
    bar.addEventListener('pointercancel', leave);
    bar.addEventListener('pointerleave', () => { if (press === null) leave(); });

    function goTo(section) {
        if (section === stops[0]) window.scrollTo({ top: 0 });
        else section.scrollIntoView();
    }
    bar.addEventListener('keydown', event => {
        const here = stops.indexOf(sectionAt(stops, window.scrollY));
        const next = { ArrowDown: here + 1, ArrowRight: here + 1, ArrowUp: here - 1, ArrowLeft: here - 1, Home: 0, End: stops.length - 1 }[event.key];
        if (next === undefined) return;
        event.preventDefault();
        goTo(stops[Math.min(stops.length - 1, Math.max(0, next))]);
    });
    bar.addEventListener('focus', () => {
        if (bar.matches(':focus-visible')) describe(sectionAt(stops, window.scrollY), page);
    });
}

/* The lamp over the photo follows the mouse, a little behind it. */
function configureLamp() {
    const hero = document.querySelector('.hero');
    if (!hero || reducedMotion.matches) return;
    const lamp = hero.querySelector('.lamp');
    const rest = { x: 42, y: 27 };
    const place = { ...rest };
    let goal = rest;
    let frame = 0;

    function draw() {
        let left = 0;
        for (const axis of ['x', 'y']) {
            const step = goal[axis] - place[axis];
            place[axis] += step * 0.085;
            left += Math.abs(step);
            lamp.style.setProperty('--' + axis, place[axis].toFixed(2) + '%');
        }
        frame = left > 0.1 ? requestAnimationFrame(draw) : 0;
    }
    function shine(where) {
        goal = where;
        if (!frame) frame = requestAnimationFrame(draw);
    }
    hero.addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse') return;
        const box = lamp.getBoundingClientRect();
        const share = (at, start, size) => Math.min(1, Math.max(0, (at - start) / size));
        shine({
            x: 18 + 64 * share(event.clientX, box.left, box.width),
            y: 14 + 42 * share(event.clientY, 0, window.innerHeight)
        });
    }, { passive: true });
    hero.addEventListener('pointerleave', () => shine(rest));
}

/* Parts below the first screen fade in when they come into view. */
function configureScrollReveal() {
    if (reducedMotion.matches || !('IntersectionObserver' in window)) return;
    const parts = 'main :is(h2, .label, .lead, .statement, .frame, .photo-row, .rows article, .facts li, .roadmap-top, .roadmap-stages, .roadmap-panels, .contact-grid > *, .ways li, .next)';
    // Everything above the lower edge of the screen counts, so nothing stays hidden after a jump down the page.
    const observer = new IntersectionObserver(entries => {
        let turn = 0;
        for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            observer.unobserve(entry.target);
            // Only the parts on the screen take turns. Everything further up is simply there.
            if (entry.boundingClientRect.bottom > 0) entry.target.style.setProperty('--i', turn++);
            entry.target.classList.add('seen');
        }
    }, { rootMargin: '9999999px 0px -9% 0px' });
    for (const part of document.querySelectorAll(parts)) {
        if (part.closest('.cv, .tree') || part.getBoundingClientRect().top < window.innerHeight) continue;
        part.classList.add('in');
        observer.observe(part);
    }
}

/* Touch screens have no pointer to hover with, so a picture turns to colour in the middle of the screen. */
function configureColour() {
    if (!matchMedia('(hover: none)').matches || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
        for (const entry of entries) entry.target.classList.toggle('lit', entry.isIntersecting);
    }, { rootMargin: '-38% 0px -38% 0px' });
    for (const part of document.querySelectorAll('.photo, .branch')) observer.observe(part);
}

/* The branches of the language tree grow when it comes into view. */
function configureTree() {
    const tree = document.querySelector('.tree');
    if (!tree || reducedMotion.matches) return;
    tree.classList.add('waiting');
    const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        tree.classList.remove('waiting');
        observer.disconnect();
    }, { threshold: 0.25 });
    observer.observe(tree);
}

function configureRoadmap() {
    const roadmap = document.getElementById('roadmap');
    if (!roadmap) return;
    const tablist = roadmap.querySelector('.roadmap-stages');
    const tabs = Array.from(tablist.querySelectorAll('[data-stage]'));
    const panels = Array.from(roadmap.querySelectorAll('[data-stage-panel]'));
    tablist.setAttribute('role', 'tablist');
    tabs.forEach(tab => tab.setAttribute('role', 'tab'));
    panels.forEach(panel => {
        panel.setAttribute('role', 'tabpanel');
        panel.setAttribute('aria-labelledby', 'stage-' + panel.dataset.stagePanel);
        panel.tabIndex = 0;
    });

    function selectTab(index, moveFocus = false, animate = true) {
        const selected = tabs[index];
        tabs.forEach(tab => {
            const active = tab === selected;
            tab.setAttribute('aria-selected', String(active));
            tab.tabIndex = active ? 0 : -1;
        });
        for (const panel of panels) {
            panel.getAnimations().forEach(animation => animation.cancel());
            panel.hidden = panel.dataset.stagePanel !== selected.dataset.stage;
            if (!panel.hidden && animate && !reducedMotion.matches) {
                panel.animate(
                    [{ opacity: .45, transform: 'translateY(5px)' }, { opacity: 1, transform: 'translateY(0)' }],
                    { duration: 260, easing: 'ease-out' }
                );
            }
        }
        if (moveFocus) selected.focus();
    }

    tablist.hidden = false;
    tabs.forEach((tab, index) => {
        tab.addEventListener('click', () => selectTab(index));
        tab.addEventListener('keydown', event => {
            const destinations = {
                ArrowLeft: (index + tabs.length - 1) % tabs.length,
                ArrowRight: (index + 1) % tabs.length,
                Home: 0,
                End: tabs.length - 1
            };
            if (!Object.hasOwn(destinations, event.key)) return;
            event.preventDefault();
            selectTab(destinations[event.key], true);
        });
    });
    reducedMotion.addEventListener('change', () => {
        if (reducedMotion.matches) panels.forEach(panel => panel.getAnimations().forEach(animation => animation.cancel()));
    });
    selectTab(1, false, false);
}

document.addEventListener('DOMContentLoaded', () => {
    const loader = document.querySelector('.page-loader');
    if (loader) {
        const finish = () => {
            loader.hidden = true;
            root.classList.remove('intro-loading');
        };
        if (root.classList.contains('intro-loading')) {
            loader.addEventListener('animationend', event => { if (event.target === loader) finish(); });
            setTimeout(finish, 950);
        } else finish();
    }
    configureTheme();
    configureNavigation();
    configureLamp();
    configureTree();
    configureRoadmap();
    configureSlideBar();
    configureScrollReveal();
    configureColour();
});
