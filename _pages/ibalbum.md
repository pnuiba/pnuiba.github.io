---
layout: page
title: IBAlbum
permalink: /ibalbum/
nav: true
nav_order: 3
images:
  lightbox2: true
---

{% assign dated = site.projects | where_exp: "p", "p.category != '소모임' and p.date" | sort: "date" | reverse %}
{% assign ongoing = site.projects | where: "category", "소모임" | sort: "importance" %}
{% assign activities = dated | concat: ongoing %}

<div class="album-gallery" aria-label="IBA 활동 사진">
  {% for project in activities %}
    {% if project.images %}{% assign photos = project.images %}{% else %}{% assign photos = project.img | split: '|' %}{% endif %}
    {% assign cover = project.img | default: photos.first %}
    {% assign cover_photos = cover | split: '|' %}
    {% assign photos = cover_photos | concat: photos | uniq %}
    {% for photo in photos %}
      {% if forloop.first %}
      {% assign dimensions = site.data.activity_photos[photo] %}
      <a class="album-photo" href="{{ photo | relative_url }}" data-date="{% unless project.category == '소모임' %}{{ project.date | date: '%Y-%m-%d' }}{% endunless %}" data-activity="activity-{{ project.slug }}" data-lightbox="activity-{{ project.slug }}" data-title="{{ project.title | escape }}{% if photos.size > 1 %} ({{ forloop.index }}/{{ photos.size }}){% endif %}" aria-label="{{ project.title | escape }} 사진 크게 보기{% if photos.size > 1 %} ({{ forloop.index }}/{{ photos.size }}){% endif %}">
        <img src="{{ photo | relative_url }}" alt="{{ project.title | escape }}" loading="lazy" decoding="async"{% if dimensions %} width="{{ dimensions.width }}" height="{{ dimensions.height }}"{% endif %}>
        {% if photos.size > 1 %}<span class="album-photo-count" aria-hidden="true">사진 {{ photos.size }}장</span>{% endif %}
        <span class="album-caption">
          <span class="album-caption-title">{{ project.title | escape }}</span>
          {% if project.description %}<span class="album-caption-description">{{ project.description | escape }}</span>{% endif %}
          {% unless project.category == '소모임' %}<time class="album-caption-date" datetime="{{ project.date | date: '%Y-%m-%d' }}">{{ project.date | date: '%Y.%m' }}</time>{% endunless %}
        </span>
      </a>
      {% else %}
      <a hidden href="{{ photo | relative_url }}" data-lightbox="activity-{{ project.slug }}" data-title="{{ project.title | escape }} ({{ forloop.index }}/{{ photos.size }})"></a>
      {% endif %}
    {% endfor %}
  {% endfor %}
</div>
<script src="{{ '/assets/js/ibalbum-gallery.js' | relative_url | bust_file_cache }}" defer></script>
<script src="{{ '/assets/js/ibalbum-swipe.js' | relative_url | bust_file_cache }}" defer></script>
