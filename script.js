const root = document.documentElement;
root.classList.add('js');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

try {
    const homePage = location.pathname.endsWith('/') || location.pathname.endsWith('/index.html');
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
    const toggle = document.getElementById('theme-toggle');
    let transition;
    let selected = root.dataset.theme === 'dark' ? 'dark' : 'light';
    function updateLabel() {
        toggle.setAttribute('aria-label', root.dataset.theme === 'dark'
            ? 'Switch to light mode' : 'Switch to dark mode');
    }
    updateLabel();
    toggle.addEventListener('click', () => {
        selected = selected === 'dark' ? 'light' : 'dark';
        const next = selected;
        const apply = () => {
            root.dataset.theme = next;
            updateLabel();
        };
        if (transition) transition.skipTransition();
        if (!reducedMotion.matches && document.startViewTransition) {
            transition = document.startViewTransition(apply);
        } else {
            apply();
            if (!reducedMotion.matches) {
                toggle.animate([{ opacity: .6, transform: 'rotate(-15deg)' }, { opacity: 1, transform: 'rotate(0)' }], { duration: 220, easing: 'ease-out' });
            }
        }
        try {
            localStorage.setItem('theme', next);
        } catch {
            // The current page still follows the selected theme.
        }
    });
}

function configureNavigation() {
    const navbar = document.querySelector('.navbar');
    const menu = document.getElementById('menu-icon');
    const links = document.getElementById('nav-links');

    function showMenu(open) {
        menu.setAttribute('aria-expanded', String(open));
        links.classList.toggle('nav-active', open);
    }

    menu.addEventListener('click', () => {
        showMenu(!links.classList.contains('nav-active'));
        if (links.classList.contains('nav-active')) links.querySelector('a').focus();
    });
    navbar.addEventListener('click', event => {
        if (event.target.closest('a')) showMenu(false);
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && links.classList.contains('nav-active')) {
            showMenu(false);
            menu.focus();
        }
    });
    for (const event of ['focusin', 'pointerdown']) {
        document.addEventListener(event, e => {
            if (!navbar.contains(e.target)) showMenu(false);
        });
    }
    matchMedia('(max-width: 46rem)').addEventListener('change', () => showMenu(false));

    const entries = Array.from(links.querySelectorAll('a[href^="#"]'), link => ({
        link, section: document.querySelector(link.hash)
    }));
    if (!entries.length) return;

    function highlightSection() {
        const distance = Math.max(1, root.scrollHeight - window.innerHeight);
        root.style.setProperty('--reading-progress', Math.min(1, Math.max(0, window.scrollY / distance)));

        const atEnd = window.scrollY + window.innerHeight >= root.scrollHeight - 2;
        const section = atEnd ? entries.at(-1) :
            entries.findLast(item => item.section.getBoundingClientRect().top <= window.innerHeight * 0.33);
        for (const entry of entries) {
            if (entry === section) entry.link.setAttribute('aria-current', 'location');
            else entry.link.removeAttribute('aria-current');
        }
    }
    highlightSection();
    window.addEventListener('scroll', highlightSection, { passive: true });
    window.addEventListener('resize', highlightSection);
    if ('ResizeObserver' in window) {
        new ResizeObserver(highlightSection).observe(document.querySelector('main'));
    }
}

function configureScrollReveal() {
    if (reducedMotion.matches || !('IntersectionObserver' in window)) return;
    const sections = document.querySelectorAll('main .chapter');
    const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            observer.unobserve(entry.target);
            if (!reducedMotion.matches) {
                entry.target.animate(
                    [{ opacity: .55, transform: 'translateY(16px)' }, { opacity: 1, transform: 'translateY(0)' }],
                    { duration: 450, easing: 'cubic-bezier(.2,.7,.3,1)' }
                );
            }
        }
    }, { threshold: .12 });
    sections.forEach(section => {
        if (section.getBoundingClientRect().top > innerHeight) observer.observe(section);
    });
    reducedMotion.addEventListener('change', () => {
        if (reducedMotion.matches) sections.forEach(section => section.getAnimations().forEach(animation => animation.cancel()));
    });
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
            if (loader.hidden) return;
            const firstVisit = root.classList.contains('intro-loading');
            loader.hidden = true;
            root.classList.remove('intro-loading');
            if (firstVisit && !reducedMotion.matches && !location.hash) {
                const hero = document.querySelector('.hero');
                hero.classList.add('hero-entrance');
                setTimeout(() => hero.classList.remove('hero-entrance'), 1000);
            }
        };
        if (root.classList.contains('intro-loading')) {
            loader.addEventListener('animationend', event => { if (event.target === loader) finish(); });
            setTimeout(finish, 800);
        } else finish();
    }
    configureTheme();
    configureNavigation();
    configureRoadmap();
    configureScrollReveal();
});
