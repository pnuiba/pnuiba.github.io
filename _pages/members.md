---
layout: page
title: Members
permalink: /members/
nav: true
nav_order: 2
---

{% assign members = site.data.members %}
{% if members == empty or members == nil %}

<p>등록된 부원이 없습니다.</p>

{% else %}
{% assign generations = members | map: "generation" | uniq | sort | reverse %}

<div class="members-search" role="search" hidden>
  <button type="button" class="members-search-toggle" aria-label="부원 이름 검색" aria-expanded="false" aria-controls="members-search-field">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg>
  </button>
  <div class="members-search-field" id="members-search-field" inert>
    <input type="search" placeholder="이름 검색" aria-label="전체 기수 부원 이름 검색" aria-controls="members-search-results" autocomplete="off">
  </div>
  <div class="members-search-results" id="members-search-results" hidden></div>
</div>

<nav class="awards-tabs members-tabs" aria-label="기수 선택 · 좌우로 스크롤" tabindex="0">
  {% for gen in generations %}
    <a class="awards-tab" href="#{{ gen }}기" data-term="{{ gen }}기">{{ gen }}기</a>
  {% endfor %}
</nav>

{% for gen in generations %}
{% assign group = members | where: "generation", gen %}
<section class="awards-term" id="{{ gen }}기" data-term="{{ gen }}기">
  <h2 class="sr-only">{{ gen }}기</h2>
  <ul class="members-grid">
    {% for m in group %}
      <li class="member" id="member-{{ gen }}-{{ forloop.index }}" data-name="{{ m.name | escape }}" data-generation="{{ gen }}" data-department="{{ m.department | escape }}" tabindex="-1">
        <div class="member-head">
          <p class="member-name"><span>{{ m.name | escape }}</span></p>
          {% if m.roles %}<div class="member-roles">{% for role in m.roles %}<span class="member-role">{{ role | escape }}</span>{% endfor %}</div>{% endif %}
        </div>
        {% if m.department %}<p class="member-dept">{{ m.department | escape }}</p>{% endif %}
        {% if m.graduate_school %}<p class="member-note">{{ m.graduate_school | escape }}</p>{% endif %}
        {% if m.portfolio %}<a class="member-portfolio" href="{{ m.portfolio | escape }}" target="_blank" rel="noopener noreferrer">Portfolio ↗</a>{% endif %}
        {% if m.note %}<p class="member-note">{{ m.note | escape }}</p>{% endif %}
      </li>
    {% endfor %}
  </ul>
</section>
{% endfor %}

<script src="{{ '/assets/js/archive.js' | relative_url | bust_file_cache }}"></script>
<script>
  (() => {
    const archive = IbaArchive.tabs({ records: '.member', mark: 'is-selected', block: 'center' });
    const box = document.querySelector('.members-search');
    const title = document.querySelector('.post-header .post-title');
    if (title) {
      const row = document.createElement('div');
      row.className = 'members-title-row';
      title.before(row);
      row.append(title, box);
    }
    IbaArchive.search({
      box,
      toggle: box.querySelector('.members-search-toggle'),
      items: [...document.querySelectorAll('.member')].map(el => ({
        el,
        text: el.dataset.name,
        label: el.dataset.name,
        meta: el.dataset.generation + '기' + (el.dataset.department ? ' · ' + el.dataset.department : '')
      })),
      pick: ({ el }) => {
        history.replaceState(null, '', '#' + el.dataset.generation + '기');
        archive.select(el, true);
      }
    });
  })();
</script>
{% endif %}
