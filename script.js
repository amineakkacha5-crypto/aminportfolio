const root = document.documentElement;
root.classList.add('js');

try {
    if (localStorage.getItem('theme') === 'dark') root.dataset.theme = 'dark';
} catch {
    // Storage is optional, including when opening a local copy.
}

function configureTheme() {
    const toggle = document.getElementById('theme-toggle');
    function updateLabel() {
        toggle.setAttribute('aria-label', root.dataset.theme === 'dark'
            ? 'Switch to light mode' : 'Switch to dark mode');
    }
    updateLabel();
    toggle.addEventListener('click', () => {
        root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
        updateLabel();
        try {
            localStorage.setItem('theme', root.dataset.theme);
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

document.addEventListener('DOMContentLoaded', () => {
    configureTheme();
    configureNavigation();
});
