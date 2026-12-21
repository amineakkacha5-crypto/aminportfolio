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
    if (localStorage.getItem('theme') === 'dark') root.dataset.theme = 'dark';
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

document.addEventListener('DOMContentLoaded', () => {
    const loader = document.querySelector('.page-loader');
    if (loader) {
        const finish = () => { loader.hidden = true; root.classList.remove('intro-loading'); };
        if (root.classList.contains('intro-loading')) {
            loader.addEventListener('animationend', event => { if (event.target === loader) finish(); });
            setTimeout(finish, 800);
        } else finish();
    }
    configureTheme();
    configureNavigation();
    configureScrollReveal();
});
