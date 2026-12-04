---
layout: page
title: IBAwards
permalink: /ibawards/
nav: true
nav_order: 4
images:
  lightbox2: true
---

<script>
  (function () {
    var navigation = performance.getEntriesByType('navigation')[0];
    if (!navigation || navigation.type !== 'reload') return;
    history.scrollRestoration = 'manual';
    history.replaceState(history.state, '', location.pathname + location.search);
    function resetScroll() { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); }
    resetScroll();
    window.addEventListener('pageshow', function (event) {
      if (!event.persisted) requestAnimationFrame(resetScroll);
    });
  })();
</script>

{% assign awards = site.data.awards | where_exp: "t", "t.items.size > 0" %}

{% if awards.size > 0 %}
<section class="awards-orbit" hidden aria-label="전체 수상 기록 탐색">
  <div class="award-orbit-stage" tabindex="0" role="group" aria-roledescription="캐러셀" aria-label="수상 기록 구면 탐색">
    <canvas class="award-orbit-canvas" aria-hidden="true"></canvas>
  </div>
</section>

<div class="awards-search" role="search" hidden>
  <div class="awards-search-field">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg>
    <input type="search" class="awards-search-input" placeholder="대회명, 수상자, 연도로 검색" aria-label="수상 기록 검색" aria-controls="awards-search-results" autocomplete="off">
  </div>
  <div class="awards-search-results" id="awards-search-results" hidden></div>
</div>
{% endif %}

<nav class="awards-tabs" aria-label="연도 선택">
  {% for t in awards %}<a class="awards-tab" href="#{{ t.term }}" data-term="{{ t.term }}">{{ t.term }}</a>{% endfor %}
</nav>

{% for t in awards %}
<section class="awards-term" id="{{ t.term }}" data-term="{{ t.term }}">
  <h2 class="awards-term-title">{{ t.term }}</h2>
  {% assign full_items = t.items | where_exp: "a", "a.images or a.image or a.comment or a.slides" %}
  {% assign brief_items = t.items | where_exp: "a", "a.images == nil and a.image == nil and a.comment == nil and a.slides == nil" %}
  {% if full_items.size > 0 %}
  <ol class="awards-list">
    {% for a in full_items %}
      {% if a.images %}{% assign photos = a.images %}{% elsif a.image %}{% assign photos = a.image | split: "|" %}{% else %}{% assign photos = nil %}{% endif %}
      {% assign cover = nil %}
      {% if photos %}
        {% assign cover = photos | first %}
        {% assign thumb = cover | replace_first: 'assets/img/awards/', '/assets/img/awards/thumbnails/' | append: '.jpg' %}
        {% assign thumb_files = site.static_files | where: 'path', thumb %}
        {% if thumb_files.size > 0 %}{% assign cover = thumb %}{% endif %}
      {% endif %}
      <li class="award award-record" id="{% if a.id %}award-{{ a.id }}{% else %}award-{{ t.term }}-record-{{ forloop.index }}{% endif %}" tabindex="-1" {% include award_record_data.liquid award=a term=t.term image=cover %}>
        <div class="award-when">
          {% if a.date %}<time datetime="{{ a.date | date: '%Y-%m-%d' }}">{{ a.date | date: '%b %d' }}</time>{% elsif a.date_label %}<span>{{ a.date_label | escape }}</span>{% else %}<time>—</time>{% endif %}
        </div>

        {% if photos %}
          {% capture gallery %}award-{{ t.term }}-{{ forloop.index }}{% endcapture %}
          <div class="award-media">
            {% for photo in photos %}
              <a href="{{ photo | relative_url }}" data-lightbox="{{ gallery }}" data-title="{{ a.title | escape }}{% if photos.size > 1 %} ({{ forloop.index }}/{{ photos.size }}){% endif %}"{% unless forloop.first %} hidden{% endunless %}>
                {% if forloop.first %}<img src="{{ cover | relative_url }}" alt="{{ a.title | escape }}" loading="lazy" decoding="async">{% endif %}
              </a>
            {% endfor %}
            {% if photos.size > 1 %}<span class="award-media-count">+{{ photos.size | minus: 1 }}</span>{% endif %}
          </div>
        {% else %}
          <div class="award-media award-media--empty" aria-hidden="true"><i class="fa-regular fa-image"></i></div>
        {% endif %}

        <div class="award-body">
          <div class="award-head">
            {% if a.grade and a.teams == nil %}
              <p class="award-grades">{% for g in a.grade %}{% include award_grade.liquid grade=g %}{% endfor %}</p>
            {% endif %}
            <h3 class="award-title"><span class="award-title-text">{{ a.title }}</span>{% if a.slides %}{% if a.slides contains '://' %}{% assign slides_url = a.slides %}{% else %}{% assign slides_url = a.slides | relative_url %}{% endif %} <a class="award-pdf" href="{{ slides_url }}" target="_blank" rel="noopener">PDF</a>{% endif %}</h3>
            {% if a.teams %}
              <ul class="award-teams">
                {% for team in a.teams %}
                  <li>
                    {% include award_grade.liquid grade=team.grade %}
                    <span class="award-members">{% for m in team.members %}<span>{{ m }}</span>{% endfor %}</span>
                  </li>
                {% endfor %}
              </ul>
            {% elsif a.members %}
              <p class="award-members">{% if a.team_name %}<span>{{ a.team_name | escape }}</span>{% endif %}{% for m in a.members %}<span>{{ m }}</span>{% endfor %}{% if a.members_note %} <span>{{ a.members_note | escape }}</span>{% endif %}</p>
            {% endif %}
            {% if a.organizer %}<p class="award-organizer"><span>주최</span>{{ a.organizer | escape }}</p>{% endif %}
          </div>
          <div class="award-summary-wrap">
            <div class="award-summary{% unless a.comment %} award-summary--empty{% endunless %}">
              <span class="award-summary-label">Summary</span>
              {% if a.comment %}<p><span class="award-summary-text">{{ a.comment | escape }}</span></p>{% endif %}
            </div>
          </div>
        </div>
      </li>
    {% endfor %}
  </ol>
  {% endif %}
  {% if brief_items.size > 0 %}
  <div class="awards-brief">
    {% if full_items.size > 0 %}<h3 class="awards-brief-title">그 외 수상</h3>{% endif %}
    <ul class="awards-brief-list">
      {% for a in brief_items %}
        <li class="award-record" id="{% if a.id %}award-{{ a.id }}{% else %}award-{{ t.term }}-record-{{ forloop.index | plus: full_items.size }}{% endif %}" tabindex="-1" {% include award_record_data.liquid award=a term=t.term %}>
          <span class="awards-brief-grades">{% for g in a.grade %}{% include award_grade.liquid grade=g %}{% endfor %}</span>
          <span class="awards-brief-name">{{ a.title }}</span>
          {% if a.members %}<span class="award-members">{% for m in a.members %}<span>{{ m }}</span>{% endfor %}</span>{% endif %}
        </li>
      {% endfor %}
    </ul>
  </div>
  {% endif %}
</section>
{% endfor %}

<script src="{{ '/assets/js/archive.js' | relative_url | bust_file_cache }}"></script>
<script>
  (() => {
    const archive = IbaArchive.tabs({ records: '.award-record', mark: 'is-highlighted', block: 'start' });
    IbaArchive.search({
      box: document.querySelector('.awards-search'),
      items: [...document.querySelectorAll('.award-record')].map(el => {
        const { title, members, grade, year, date } = el.dataset;
        return { el, text: [title, members, grade, year, date].join(' '), label: title, meta: [year, grade, members].filter(Boolean).join(' · ') };
      }),
      pick: ({ el }) => {
        history.pushState(null, '', '#' + el.id);
        archive.select(el, true);
      }
    });
  })();
</script>
<script src="{{ '/assets/js/ibawards-archive.js' | relative_url | bust_file_cache }}" defer></script>
