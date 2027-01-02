/* STUDLYF section bridge: auto-height + in-app CTA routing for embedded artifact sections */
(function () {
  'use strict';

  var section = document.documentElement.getAttribute('data-studylf-section') || '';

  function send(payload) {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(
        Object.assign({ source: 'studylf-section', section: section }, payload),
        '*'
      );
    }
  }

  /* ── Auto-height reporting ───────────────────────────────── */
  var lastHeight = 0;
  function measureContentHeight() {
    if (!document.body) return 0;
    var maxBottom = 0;
    var children = document.body.children;
    for (var i = 0; i < children.length; i++) {
      var el = children[i];
      if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') continue;
      var bottom = el.getBoundingClientRect().bottom;
      if (bottom > maxBottom) maxBottom = bottom;
    }
    var bodyHeight = document.body.getBoundingClientRect().height || 0;
    return Math.max(Math.ceil(maxBottom), Math.ceil(bodyHeight));
  }

  function reportHeight() {
    var h = measureContentHeight();
    if (h > 0 && Math.abs(h - lastHeight) > 2) {
      lastHeight = h;
      send({ type: 'studylf:height', height: h });
    }
  }

  if (typeof ResizeObserver !== 'undefined' && document.body) {
    new ResizeObserver(reportHeight).observe(document.body);
  }
  window.addEventListener('load', reportHeight);
  window.addEventListener('resize', reportHeight);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(reportHeight);
  }
  [80, 350, 900, 1800].forEach(function (ms) {
    window.setTimeout(reportHeight, ms);
  });

  /* ── CTA routing into STUDLYF ───────────────────────────── */
  var JOURNEY_ROUTES = {
    'Explore Founder Workspace': '/founders',
    'Explore Market Opportunities': '/opportunities',
    'Explore Mentor Network': '/mentors',
    'Explore Product & Builders': '/templates',
    'Explore Growth Channels': '/founders',
    'Explore Investor Platform': '/investors',
    'Explore Ecosystem Scale': '/opportunities',
  };

  var NEWS_SLUGS = {
    'From Campus Ideas to Real-World Startups: The Next Generation of Indian Founders':
      '/news/from-campus-ideas-to-real-world-startups',
    'How to Turn a Startup Idea into Your First MVP':
      '/news/how-to-turn-a-startup-idea-into-your-first-mvp',
    'What Should Founders Prepare Before Approaching Investors?':
      '/news/what-should-founders-prepare-before-approaching-investors',
    'AI Is Changing How Early-Stage Startups Build Products':
      '/news/ai-is-changing-how-early-stage-startups-build-products',
    'From Student Project to Startup: A Practical Roadmap':
      '/news/from-student-project-to-startup-a-practical-roadmap',
    'Understanding Startup Funding: Pre-Seed, Seed and Series A':
      '/news/understanding-startup-funding-pre-seed-seed-and-series-a',
    'Why Customer Validation Matters More Than Just Having an Idea':
      '/news/why-customer-validation-matters-more-than-just-having-an-idea',
    "Navigating India's Public Incubator & Startup Recognition Frameworks":
      '/news/india-startup-policy-and-incubator-support-overview',
  };

  var PILLAR_ROUTES = ['/opportunities', '/investors', '/mentors', '/founders'];
  var HUB_ROUTES = {
    'Explore Startups': '/investors',
    'Explore Funding': '/opportunities',
    'Explore Mentorship': '/mentors',
  };

  function cleanText(el) {
    return (el.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function resolveRoute(el) {
    var text = cleanText(el);

    if (section === 'ecosystem-constellation') {
      if (el.matches('.node .chip, .node')) {
        var node = el.closest('.node');
        var idx = node ? Number(node.getAttribute('data-i')) : -1;
        return PILLAR_ROUTES[idx] || null;
      }
      if (el.matches('button.btn')) return '/opportunities';
      if (el.matches('.core')) return '/founders';
      return null;
    }

    if (section === 'ecosystem-hub') {
      var hubRoute = el.getAttribute('data-route');
      if (hubRoute) return hubRoute;
      if (el.matches('#panel button.btn')) return HUB_ROUTES[text] || null;
      return null;
    }

    if (section === 'opportunities-network') {
      var oppRoute = el.getAttribute('data-route');
      if (oppRoute) return oppRoute;
      if (el.matches('#grid button.cta')) return '/opportunities';
      return null;
    }

    if (section === 'startup-journey') {
      if (el.matches('button.explore')) return JOURNEY_ROUTES[text] || '/founders';
      return null;
    }

    if (section === 'startup-news') {
      if (el.matches('.featured .readlink, .featured-cta')) {
        var slug = el.getAttribute('data-slug');
        if (slug) return '/news/' + slug;
        var feat = el.closest('.featured, .featured-carousel');
        var heading = feat ? feat.querySelector('h3') : null;
        return (heading && NEWS_SLUGS[cleanText(heading)]) ||
          '/news/from-campus-ideas-to-real-world-startups';
      }
      if (el.matches('#grid .card')) {
        var cardSlug = el.getAttribute('data-slug');
        if (cardSlug) return '/news/' + cardSlug;
        var h4 = el.querySelector('h4');
        return h4 ? NEWS_SLUGS[cleanText(h4)] || null : null;
      }
      return null;
    }

    return null;
  }

  /* Make clickable decorative cards feel interactive */
  if (section === 'ecosystem-constellation') {
    var style = document.createElement('style');
    style.textContent = '.node .chip,.core{cursor:pointer}';
    document.head.appendChild(style);
  } else if (section === 'startup-news') {
    var style2 = document.createElement('style');
    style2.textContent = '#grid .card{cursor:pointer}';
    document.head.appendChild(style2);
  }

  document.addEventListener('click', function (e) {
    // Never intercept real external links (official portals, Instagram)
    var anchor = e.target.closest('a[href]');
    if (anchor) return;

    var target =
      e.target.closest('.node .chip, .core, button.btn, #panel button.btn, #grid button.cta, [data-route], button.explore, .featured .readlink, .featured-cta, #grid .card');
    if (!target) return;

    // Category/search controls inside the directory stay interactive locally
    if (e.target.closest('.cats, .chips, .toolbar, .pill, .navbtn')) return;

    var route = resolveRoute(target);
    if (!route) return;

    e.preventDefault();
    send({ type: 'studylf:navigate', route: route });
  });
})();
