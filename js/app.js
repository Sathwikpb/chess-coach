/* app.js: switches between the seven sections. Each is built the first time it is opened. */
const App = (() => {
  const PAGES = { course: CoursePage, path: PathPage, visual: Visual, play: Play, openings: Openings, train: Train, guide: GuidePage };
  const ready = new Set();

  function go(name, argument) {
    if (!PAGES[name]) name = 'course';
    for (const section of document.querySelectorAll('main > section')) section.hidden = section.id !== 'tab-' + name;
    for (const button of document.querySelectorAll('nav [data-tab]')) {
      if (button.dataset.tab === name) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    }
    if (!ready.has(name)) {
      PAGES[name].init(document.getElementById('tab-' + name));
      ready.add(name);
    }
    PAGES[name].show(argument);
    Store.data.tab = name;
    Store.save();
    // on a phone some sections live under "More": light that up instead
    openMore(false);
    if (more.parentElement.querySelector('.more-menu [data-tab="' + name + '"]')) more.setAttribute('aria-current', 'page');
    else more.removeAttribute('aria-current');
    window.scrollTo(0, 0);
  }

  const nav = document.querySelector('nav');
  const more = nav.querySelector('[data-more]');
  function openMore(open) {
    nav.classList.toggle('more-open', open);
    more.setAttribute('aria-expanded', String(open));
  }

  nav.addEventListener('click', (event) => {
    if (event.target.closest('[data-more]')) { openMore(!nav.classList.contains('more-open')); return; }
    const button = event.target.closest('[data-tab]');
    if (button) go(button.dataset.tab);
  });
  document.addEventListener('click', (event) => { if (!nav.contains(event.target)) openMore(false); });

  return { go };
})();

// The course is shown once to anyone who has not met it yet; after that, wherever you were.
App.go((Store.data.course.seen && Store.data.tab) || 'course');
