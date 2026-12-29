/*!
 * UNIKAT Real Estate 2.0 — interfejs i ruch (bez zależności).
 *
 * Formularzy NIE dotyka — ich wysyłka jest 1:1 w assets-js/unikat-forms.js.
 * Z 1.6.6 zostaje logika: menu, kotwice (#kontakt → formularz na dole), liczniki, suwak „przed/po”,
 * okna realizacji. Nowe: odsłanianie sekcji, paralaksa tła hero, zdjęcia „O nas” i zdjęć usług,
 * kroki „Jak działamy” rozwijane przewijaniem, rosnące wideo, mozaika opinii (wzór: Czerski 1.1.27),
 * podpowiedź ruchem na suwaku „przed/po”. Intro to czysty CSS (.intro-on z <head>).
 * 2.1: film pod hero (rusza sam bez dźwięku po wjeździe na ekran, przycisk włącza dźwięk), usługi
 * w akordeonie ze zdjęciem, proces bez przypinania (same kafle w CSS), okna realizacji bez zacinania
 * (zdjęcie ładuje się już przy najechaniu na kartę).
 *
 * Zasady ruchu (jak IDEAdom): ukrywa wyłącznie CSS pod klasą .anim (bezpiecznik 3 s w <head>);
 * efekty przewijania liczone z pozycji, nie z czasu — po skoku do kotwicy widać stan końcowy;
 * przy „ogranicz ruch” nic się nie rusza i wszystko jest widoczne.
 */
(function () {
	'use strict';

	var W = window, D = document, H = D.documentElement;
	var mq = W.matchMedia ? function (q) { return W.matchMedia(q).matches; } : function () { return false; };
	var reduce = mq('(prefers-reduced-motion: reduce)');
	var fx = !reduce && 'IntersectionObserver' in W;
	if (fx) { H.classList.add('fx'); }
	var raf = W.requestAnimationFrame || function (f) { return setTimeout(f, 16); };
	var introOn = H.classList.contains('intro-on');
	var INTRO_MS = 2500;

	function $(s, c) { return (c || D).querySelector(s); }
	function $$(s, c) { return Array.prototype.slice.call((c || D).querySelectorAll(s)); }
	function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

	var vh = W.innerHeight || H.clientHeight;
	var fine = mq('(hover: hover) and (pointer: fine)');

	/* ============================================================ menu (1.6.6) */
	var nav = D.getElementById('nav');
	var navToggle = D.getElementById('navToggle');
	var navMenu = D.getElementById('navMenu');
	if (navToggle && navMenu) {
		var closeMenu = function () {
			navToggle.classList.remove('active');
			navMenu.classList.remove('active');
			D.body.classList.remove('nav-open');
			navToggle.setAttribute('aria-expanded', 'false');
		};
		navToggle.addEventListener('click', function () {
			var isOpen = navToggle.classList.toggle('active');
			navMenu.classList.toggle('active', isOpen);
			D.body.classList.toggle('nav-open', isOpen);
			navToggle.setAttribute('aria-expanded', String(isOpen));
		});
		$$('a', navMenu).forEach(function (a) { a.addEventListener('click', closeMenu); });
		D.addEventListener('keydown', function (e) {
			if (e.key === 'Escape' && navMenu.classList.contains('active')) { closeMenu(); }
		});
	}

	/* ============================================================ kotwice (1.6.6) */
	// 23.11.2026: kotwica do sekcji z formularzem → karta formularza (uwaga Michała: przyciski mają
	// prowadzić do formularza, nie do nagłówka sekcji). Karta = najwyższy przodek <form>, który jest
	// niewiele wyższy od samego formularza (tytuł karty, odstępy) — bez zdjęć i tekstów sekcji.
	function formCard(el) {
		var f = el.tagName === 'FORM' ? el : el.querySelector('form');
		if (!f || !f.offsetHeight) { return null; }
		var c = f, p = f.parentElement, lim = f.offsetHeight + 220;
		while (p && p !== el && p.offsetHeight <= lim) { c = p; p = p.parentElement; }
		if (p === el && el.offsetHeight <= lim) { c = el; }
		// cel to cała treść albo duży kontener z kilkoma sekcjami (np. „Przejdź do treści” → <main>) — nie formularz
		if (el.tagName === 'MAIN' || el === document.body || el.offsetHeight > 3 * c.offsetHeight) { return null; }
		return c;
	}
	// Zdjęcia i sekcje doczytywane w trakcie przewijania przesuwają cel — gdy przewijanie stanie,
	// dociągamy do aktualnej pozycji (do ~6 s). Ręczne przewinięcie przez użytkownika przerywa.
	function settleTo(wantFn, behavior) {
		var last = -1, n = 0, t = null;
		var stop = function () { clearInterval(t); W.removeEventListener('wheel', stop); W.removeEventListener('touchstart', stop); };
		W.addEventListener('wheel', stop, { passive: true });
		W.addEventListener('touchstart', stop, { passive: true });
		t = setInterval(function () {
			var y = W.pageYOffset;
			if (++n > 30) { stop(); return; }
			if (Math.abs(y - last) > 1) { last = y; return; }
			var want = Math.max(0, wantFn());
			if (Math.abs(want - y) > 6) { last = -1; W.scrollTo({ top: want, behavior: behavior }); } else { stop(); }
		}, 200);
	}
	// Kontakt celuje w FORMULARZ na dole (nie w hero) — tak jak dotąd.
	function targetTop(el) {
		var navH = nav ? nav.offsetHeight : 0;
		return el.getBoundingClientRect().top + W.pageYOffset - navH - 20;
	}
	$$('a[href*="#"]').forEach(function (anchor) {
		anchor.addEventListener('click', function (e) {
			var href = this.getAttribute('href') || '';
			var hashIdx = href.indexOf('#');
			if (hashIdx === -1) { return; }
			var urlPart = href.slice(0, hashIdx);
			var fragment = href.slice(hashIdx + 1);
			if (!fragment) { return; }
			var currentUrl = W.location.origin + W.location.pathname;
			var samePage = !urlPart || urlPart === currentUrl ||
				urlPart === currentUrl.replace(/\/$/, '') || urlPart + '/' === currentUrl;
			if (!samePage) { return; }
			var target = fragment === 'kontakt'
				? (D.getElementById('contactFormBottom') || D.getElementById('kontakt'))
				: D.getElementById(fragment);
			if (!target) { return; }
			target = formCard(target) || target;
			e.preventDefault();
			var behavior = reduce ? 'auto' : 'smooth';
			W.scrollTo({ top: targetTop(target), behavior: behavior });
			// po odsłonięciach i doładowaniu zdjęć pozycja potrafi się przesunąć — dociągamy
			settleTo(function () { return targetTop(target); }, behavior);
		});
	});

	/* ============================================================ odsłanianie */
	// [data-rv] → .in (warstwa 2.0); .reveal* → .visible (klasy z 1.6.6, np. „Dlaczego my”, opinie).
	var rvEls = $$('[data-rv], .reveal, .reveal-left, .reveal-right, .reveal-scale');
	function show(el) {
		el.classList.add(el.hasAttribute('data-rv') ? 'in' : 'visible');
	}
	if (fx) {
		// Element z maską (.u-mask, clip-path do zera) jest dla IntersectionObservera
		// niewidoczny — obserwujemy jego rodzica i odsłaniamy dziecko.
		var io = new IntersectionObserver(function (entries) {
			entries.forEach(function (en) {
				if (en.isIntersecting || en.boundingClientRect.top < 0) {
					var t = en.target;
					if (t._self) { show(t); }
					(t._rv || []).forEach(show);
					io.unobserve(t);
				}
			});
		}, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
		rvEls.forEach(function (el) {
			var t = el.classList.contains('u-mask') && el.parentElement ? el.parentElement : el;
			if (t === el) { t._self = true; } else { (t._rv = t._rv || []).push(el); }
			io.observe(t);
		});
	} else {
		rvEls.forEach(show);
	}

	/* ============================================================ liczniki (1.6.6) */
	function countUp(el) {
		var target = parseInt(el.getAttribute('data-target'), 10);
		var suffix = el.getAttribute('data-suffix') || '+';
		if (!fx) { el.textContent = target + suffix; return; }
		var t0 = null, dur = 1300; // 2.1.4: krócej (było 1,8 s)
		var now = function () { return W.performance && W.performance.now ? W.performance.now() : Date.now(); };
		var tick = function () {
			var t = now();
			if (t0 === null) { t0 = t; }
			var p = clamp((t - t0) / dur, 0, 1);
			var e = 1 - Math.pow(1 - p, 3);
			el.textContent = p < 1 ? String(Math.floor(target * e)) : target + suffix;
			if (p < 1) { raf(tick); }
		};
		raf(tick);
	}
	var counters = $$('[data-target]');
	if (fx) {
		var cio = new IntersectionObserver(function (entries) {
			entries.forEach(function (en) {
				if (!en.isIntersecting) { return; }
				cio.unobserve(en.target);
				// liczniki w hero ruszają dopiero po intro (inaczej skończą się pod zasłoną)
				var inHero = !!en.target.closest('.hero');
				setTimeout(function () { countUp(en.target); }, introOn && inHero ? 1400 : 0);
			});
		}, { threshold: 0.15 });
		// 2.1.4: w HTML stoją od razu prawdziwe wartości (zanim skrypt ruszy, nie ma „0”); liczenie od zera startuje
		// dopiero, gdy licznik ma ruszyć. Hero: w trakcie wyjścia z intro (1,4 s), a nie po nim (było 2,3 s + opóźnienie).
		counters.forEach(function (el) { cio.observe(el); });
	} else {
		counters.forEach(countUp);
	}

	/* ============================================================ usługi: akordeon ze zdjęciem (2.1) */
	/*
	 * Klik w usługę rozwija jej opis i podmienia zdjęcie z prawej (komputer). Na komputerze zawsze
	 * jedna usługa jest otwarta (zdjęcie musi do czegoś pasować); na telefonie klik w otwartą zwija ją.
	 * Bez JS wszystkie opisy są rozwinięte (CSS: html:not(.js)).
	 */
	var layoutSteps = function () {}, updateSteps = function () {};
	var svc = $('[data-svc]');
	if (svc) {
		var sEl = $$('.u-svc2__el', svc), sPh = $$('.u-svc2__ph', svc), sLicz = $('.u-svc2__licz b', svc);
		var sSet = function (k) {
			sEl.forEach(function (el, i) {
				var on = i === k;
				el.classList.toggle('is-on', on);
				var b = $('.u-svc2__btn', el);
				if (b) { b.setAttribute('aria-expanded', on ? 'true' : 'false'); }
			});
			if (k < 0) { return; }
			sPh.forEach(function (f, i) { f.classList.toggle('is-on', i === k); });
			if (sLicz) { sLicz.textContent = '0' + (k + 1); }
		};
		sEl.forEach(function (el, i) {
			var b = $('.u-svc2__btn', el);
			if (!b) { return; }
			b.addEventListener('click', function () {
				var open = el.classList.contains('is-on');
				sSet(open && !mq('(min-width: 992px)') ? -1 : i);
			});
		});
	}

	/* ============================================================ opinie: mozaika (wzór: Czerski 1.1.27) */
	/*
	 * Komputer: 3 kolumny (2 na tablecie), każda karta ma wysokość swojej treści (mozaika z wierszy
	 * po 2 px). Ściana stoi w oknie ok. 2,4 karty; „Pokaż kolejne opinie” przesuwa ją płynnie,
	 * na końcu „Wróć do początku”. Nic nie rusza się samo. Długa opinia jest przycięta do kilku linii,
	 * „Czytaj więcej” rozwija ją na miejscu (okno rośnie). Telefon (≤ 700 px): pasek przewijany
	 * palcem, strzałki po bokach i licznik „1 / N”. Bez JS: zwykła siatka, wszystkie karty widać.
	 */
	var rev = $('[data-rev]');
	var layoutRev = function () {};
	if (rev) {
		var rTor = $('.u-rev__lista', rev), rOkno = $('.u-rev__okno', rev);
		var rDalej = $('.u-rev__dalej', rev), rPokaz = $('.u-rev__pokaz', rev);
		var rLicz = $('.u-rev__licznik b', rev), rStrz = $$('[data-rev-krok]', rev);
		var rMobile = function () { return mq('(max-width: 700px)'); };
		var rCards = function () { return $$('.u-rev__karta', rTor); };
		var rTryb = false, rPoz = 0, rHt = 0, rMaks = 0, rHb0 = 0, MG = 72;
		rev.classList.add('is-js');
		var rSprawdz = function () {
			rCards().forEach(function (k) {
				if (k.classList.contains('is-open')) { return; }
				var p = $('.testimonial-text', k), b = $('.u-rev__more', k);
				if (!p || !b || !p.offsetParent) { return; }
				b.hidden = p.scrollHeight <= p.clientHeight + 2;
			});
		};
		var rUloz = function () {
			var k = rCards();
			if (rMobile()) { rTor.classList.remove('is-mozaika'); k.forEach(function (x) { x.style.gridRowEnd = ''; }); return; }
			var g = parseFloat(getComputedStyle(rTor).columnGap) || 0;
			rTor.classList.add('is-mozaika');
			var hs = k.map(function (x) { x.style.gridRowEnd = ''; return x.getBoundingClientRect().height; });
			k.forEach(function (x, i) { if (hs[i]) { x.style.gridRowEnd = 'span ' + Math.ceil((hs[i] + g) / 2); } });
		};
		var rTop = function (x) { return x.getBoundingClientRect().top - rTor.getBoundingClientRect().top; };
		var rSet = function () {
			var kon = rMaks > 0 && rPoz >= rMaks - 1;
			rTor.style.transform = rPoz ? 'translateY(' + (-rPoz) + 'px)' : '';
			rOkno.style.height = rHt + 'px';
			rOkno.classList.toggle('na-koncu', kon);
			if (rPokaz) {
				rPokaz.classList.toggle('is-gora', kon);
				var sp = $('span', rPokaz);
				if (sp) { sp.textContent = rPokaz.getAttribute(kon ? 'data-poczatek' : 'data-dalej'); }
			}
		};
		var rOknoUstaw = function () {
			var hb = 0;
			if (!rMobile()) {
				if (rHb0 && rTor.querySelector('.is-open')) {
					hb = rHb0;
				} else {
					var h = 0, c = 0, g = parseFloat(getComputedStyle(rTor).columnGap) || 16;
					rCards().forEach(function (x) { if (x.offsetHeight) { h += x.offsetHeight; c++; } });
					if (c) { hb = rHb0 = Math.round(Math.max(380, Math.min(720, 2.4 * h / c + 2 * g))); }
				}
			}
			if (!hb || rTor.offsetHeight <= hb + 40) {
				if (rTryb) {
					rTryb = false; rPoz = 0; rTor.style.transform = ''; rOkno.style.height = '';
					rOkno.classList.remove('is-przewijane', 'na-koncu');
				}
				if (rDalej) { rDalej.hidden = true; }
				return;
			}
			rTryb = true;
			rOkno.classList.add('is-przewijane');
			if (rDalej) { rDalej.hidden = false; }
			rHt = hb;
			$$('.u-rev__karta.is-open', rTor).forEach(function (x) {
				var t = rTop(x);
				if (t < rPoz) { rPoz = Math.max(0, t - 4); }
				rHt = Math.max(rHt, t + x.offsetHeight - rPoz + MG);
			});
			rMaks = Math.max(0, rTor.offsetHeight - (rHt - MG));
			rPoz = Math.min(rPoz, rMaks);
			rSet();
		};
		if (rPokaz) {
			rPokaz.addEventListener('click', function () {
				if (!rTryb) { return; }
				rLast = Date.now();
				rPoz = rPoz >= rMaks - 1 ? 0 : Math.min(rMaks, rPoz + Math.round((rHt - MG) * 0.6));
				rSet();
			});
		}
		// Tab na karcie poza oknem przesuwa okno do niej (kółko myszy przewija stronę jak zwykle)
		rOkno.addEventListener('focusin', function (e) {
			if (!rTryb) { return; }
			var x = e.target.closest ? e.target.closest('.u-rev__karta') : null;
			if (!x) { return; }
			var t = rTop(x);
			if (t < rPoz || t + x.offsetHeight > rPoz + rHt - MG) { rPoz = Math.max(0, Math.min(rMaks, t - 4)); rSet(); }
		});
		rOkno.addEventListener('scroll', function () { if (rTryb && rOkno.scrollTop) { rOkno.scrollTop = 0; } });
		rev.addEventListener('click', function (e) {
			var b = e.target.closest ? e.target.closest('.u-rev__more') : null;
			if (!b) { return; }
			var k = b.closest('.u-rev__karta');
			if (!b.getAttribute('data-czytaj')) { b.setAttribute('data-czytaj', b.textContent.trim()); }
			var otw = !k.classList.contains('is-open');
			k.classList.toggle('is-open', otw);
			b.setAttribute('aria-expanded', otw ? 'true' : 'false');
			b.textContent = b.getAttribute(otw ? 'data-zwin' : 'data-czytaj');
			rAuto = false; // ktoś czyta — mozaika przestaje się przesuwać sama (na stałe)
			rUloz();
			rOknoUstaw();
		});
		// telefon: strzałki o jedną kartę, licznik
		var rKrok = function () {
			var k = $('.u-rev__karta', rTor);
			return k ? k.offsetWidth + (parseFloat(getComputedStyle(rTor).columnGap) || 0) : 0;
		};
		var rStan = function () {
			var w = rKrok();
			if (!w || rTor.scrollWidth <= rTor.clientWidth + 2) { return; }
			var x = rTor.scrollLeft;
			if (rLicz) { rLicz.textContent = Math.min(Math.round(x / w) + 1, rTor.children.length); }
			if (rStrz[0]) { rStrz[0].disabled = x <= 2; }
			if (rStrz[1]) { rStrz[1].disabled = x >= rTor.scrollWidth - rTor.clientWidth - 2; }
		};
		rStrz.forEach(function (b) {
			b.addEventListener('click', function () {
				rLast = Date.now();
				rTor.scrollBy({ left: (+b.getAttribute('data-rev-krok')) * rKrok(), behavior: reduce ? 'auto' : 'smooth' });
			});
		});
		var rRaf = 0;
		rTor.addEventListener('scroll', function () { if (!rRaf) { rRaf = raf(function () { rRaf = 0; rStan(); }); } }, { passive: true });
		layoutRev = function () { rSprawdz(); rUloz(); rOknoUstaw(); rStan(); };

		/*
		 * Samo się zmienia (uwaga 19.11: „niech się zmieniają, dopóki ktoś nie kliknie Czytaj więcej,
		 * np. co 2 sekundy”): co 2,2 s ściana przesuwa się płynnie dalej, na końcu wraca na początek;
		 * telefon: pasek o jedną kartę. Stop na stałe po „Czytaj więcej” i po dotknięciu paska
		 * palcem; pauza pod kursorem, przy fokusie w środku, poza ekranem i w karcie w tle (WCAG 2.2.2).
		 * Przy „ogranicz ruch” nic nie jedzie samo.
		 */
		var rAuto = !reduce, rHold = false, rSeen = false, rLast = 0;
		var rTick = function () {
			if (!rAuto || rHold || !rSeen || D.hidden || Date.now() - rLast < 3000) { return; }
			if (rMobile()) {
				var w = rKrok();
				if (!w || rTor.scrollWidth <= rTor.clientWidth + 2) { return; }
				var end = rTor.scrollLeft >= rTor.scrollWidth - rTor.clientWidth - 2;
				rTor.scrollTo({ left: end ? 0 : rTor.scrollLeft + w, behavior: 'smooth' });
				return;
			}
			if (!rTryb) { return; }
			rPoz = rPoz >= rMaks - 1 ? 0 : Math.min(rMaks, rPoz + Math.round((rHt - MG) * 0.45));
			rSet();
		};
		setInterval(rTick, 2200);
		rev.addEventListener('mouseenter', function () { rHold = true; });
		rev.addEventListener('mouseleave', function () { rHold = false; });
		rev.addEventListener('focusin', function () { rHold = true; });
		rev.addEventListener('focusout', function () { rHold = false; });
		rTor.addEventListener('touchstart', function () { rAuto = false; }, { passive: true });
		if ('IntersectionObserver' in W) {
			new IntersectionObserver(function (en) {
				rSeen = en[0].isIntersecting;
				if (rSeen) { layoutRev(); }
			}, { threshold: 0.3 }).observe(rev);
		} else {
			rSeen = true;
		}
	}

	/* ============================================================ film pod hero (2.1, 2.3.0) */
	/*
	 * 2.3.0: MP4 z biblioteki mediów zamiast Bunny (wzór: Kramarczyk 2.2.0, Anna Dyła 2.6, _STANDARD 22 §12.5).
	 * W HTML tylko plakat; src filmu (720p albo 1080p wg szerokości kadru) dopiero po pierwszej interakcji
	 * albo 8 s po load. Obserwator tylko mówi, czy kadr jest widoczny: bez dźwięku gra sam w pętli, poza
	 * ekranem pauza. Klik w kadr albo „Włącz dźwięk” = od początku z dźwiękiem i kontrolkami (zdarzenie
	 * avigon_vsl_dzwiek w dataLayer). „Ogranicz ruch” albo oszczędzanie danych: bez autoodtwarzania,
	 * film rusza dopiero po kliknięciu.
	 */
	var film = $('[data-film]');
	if (film) {
		var fv = $('video', film), fp = $('.u-film__pasek i', film), fBtn = $('[data-film-dzwiek]', film);
		var fDzwiek = false, fWidac = false, fRuszyl = false;
		var fEv = ['scroll', 'wheel', 'pointerdown', 'touchstart', 'keydown', 'mousemove'];
		var fOszcz = reduce || !!(W.navigator.connection && W.navigator.connection.saveData);
		var fZrodlo = function () {
			var hd = fv.getAttribute('data-src-hd');
			var px = (film.clientWidth || W.innerWidth) * (W.devicePixelRatio || 1);
			return hd && px > 1400 ? hd : fv.getAttribute('data-src');
		};
		var fLoad = function () { if (!fv.getAttribute('src')) { fv.src = fZrodlo(); } };
		var fGraj = function () { var p = fv.play(); if (p && p.catch) { p.catch(function () {}); } };
		fv.loop = true;
		fv.addEventListener('playing', function () { film.classList.add('gra-cicho'); });
		fv.addEventListener('timeupdate', function () { if (fp && fv.duration) { fp.style.setProperty('--p', (fv.currentTime / fv.duration).toFixed(3)); } });
		var fDzwiekOn = function () {
			if (fDzwiek) { return; }
			fDzwiek = true;
			fLoad();
			fv.muted = false; fv.loop = false; fv.controls = true;
			try { fv.currentTime = 0; } catch (e) {}
			film.classList.add('is-dzwiek');
			fGraj();
			W.dataLayer = W.dataLayer || [];
			W.dataLayer.push({ event: 'avigon_vsl_dzwiek', wideo: 'film' });
		};
		if (fBtn) { fBtn.addEventListener('click', function (e) { e.stopPropagation(); fDzwiekOn(); }); }
		film.addEventListener('click', function () { if (!fDzwiek) { fDzwiekOn(); } });
		var fCicho = function () { if (fRuszyl && fWidac && !fDzwiek && !fOszcz) { fLoad(); fv.muted = true; fGraj(); } };
		var fStart = function () {
			if (fRuszyl) { return; }
			fRuszyl = true;
			fEv.forEach(function (e) { W.removeEventListener(e, fStart, { passive: true }); });
			fCicho();
		};
		fEv.forEach(function (e) { W.addEventListener(e, fStart, { passive: true }); });
		var fPoLoad = function () { setTimeout(fStart, 8000); };
		if ('complete' === D.readyState) { fPoLoad(); } else { W.addEventListener('load', fPoLoad); }
		if ('IntersectionObserver' in W) {
			new IntersectionObserver(function (en) {
				fWidac = en[0].isIntersecting;
				if (fWidac) { fCicho(); } else if (!fv.paused) { fv.pause(); }
			}, { threshold: 0.35 }).observe(film);
		} else {
			fWidac = true;
		}
	}

	/* ============================================================ suwak „przed/po” (1.6.6) + podpowiedź */
	(function () {
		var container = D.getElementById('compareContainer');
		var handle = D.getElementById('compareHandle');
		var beforeImg = container ? container.querySelector('.compare-before') : null;
		if (!container || !handle || !beforeImg) { return; }
		var isDragging = false, touched = false;

		function setPct(pct) {
			pct = Math.max(2, Math.min(98, pct));
			beforeImg.style.clipPath = 'inset(0 ' + (100 - pct) + '% 0 0)';
			handle.style.left = pct + '%';
		}
		function setPosition(x) {
			var rect = container.getBoundingClientRect();
			setPct(((x - rect.left) / rect.width) * 100);
		}
		container.addEventListener('mousedown', function (e) { touched = true; isDragging = true; setPosition(e.clientX); e.preventDefault(); });
		W.addEventListener('mousemove', function (e) { if (isDragging) { setPosition(e.clientX); } });
		W.addEventListener('mouseup', function () { isDragging = false; });
		container.addEventListener('touchstart', function (e) { touched = true; isDragging = true; setPosition(e.touches[0].clientX); }, { passive: true });
		container.addEventListener('touchmove', function (e) { if (isDragging) { setPosition(e.touches[0].clientX); } }, { passive: true });
		container.addEventListener('touchend', function () { isDragging = false; });

		// raz, gdy suwak wjedzie na ekran: 50 → 26 → 74 → 50 (widać, że można przesuwać)
		if (fx && container.hasAttribute('data-peek')) {
			var pio = new IntersectionObserver(function (entries) {
				if (!entries[0].isIntersecting) { return; }
				pio.disconnect();
				var keys = [[0, 50], [700, 26], [1500, 74], [2200, 50]], t0 = 0;
				(function step(t) {
					if (touched) { return; }
					if (!t0) { t0 = t; }
					var e = t - t0, k = 1;
					while (k < keys.length - 1 && e > keys[k][0]) { k++; }
					var a = keys[k - 1], b = keys[k];
					var p = clamp((e - a[0]) / (b[0] - a[0]), 0, 1);
					p = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
					setPct(a[1] + (b[1] - a[1]) * p);
					if (e < keys[keys.length - 1][0]) { raf(step); }
				})(0);
			}, { threshold: 0.6 });
			pio.observe(container);
		}
	})();

	/* ============================================================ okna realizacji (1.6.6) */
	// Globalne, bo karty i krzyżyki wołają je z onclick (jak dotąd).
	var lastFocus = null;
	W.openModal = function (id) {
		var modal = D.getElementById(id);
		if (!modal) { return; }
		lastFocus = D.activeElement;
		modal.classList.add('active');
		modal.setAttribute('role', 'dialog');
		modal.setAttribute('aria-modal', 'true');
		D.body.style.overflow = 'hidden';
		var close = $('.result-modal-close', modal);
		if (close) {
			close.setAttribute('aria-label', 'Zamknij');
			setTimeout(function () { try { close.focus({ preventScroll: true }); } catch (e) {} }, 60);
		}
	};
	W.closeModal = function (id) {
		var modal = D.getElementById(id);
		if (!modal) { return; }
		modal.classList.remove('active');
		D.body.style.overflow = '';
		if (lastFocus && lastFocus.focus) { try { lastFocus.focus({ preventScroll: true }); } catch (e) {} }
	};
	// 2.1: zdjęcie okna (w ukrytym oknie leniwe — content-visibility: hidden) pobieramy już przy
	// najechaniu na kartę, żeby po kliknięciu okno nie czekało na obraz (to było „zacinanie”).
	$$('.u-case').forEach(function (card) {
		var hit = $('.u-case__hit', card);
		var m = hit ? /openModal\('([^']+)'\)/.exec(hit.getAttribute('onclick') || '') : null;
		var modal = m ? D.getElementById(m[1]) : null;
		if (!modal) { return; }
		var pre = function () {
			var img = $('img', modal);
			if (!img || img.getAttribute('loading') === 'eager') { return; }
			img.setAttribute('loading', 'eager');
			if (img.decode) { img.decode().catch(function () {}); }
		};
		['pointerenter', 'focusin', 'touchstart'].forEach(function (ev) { card.addEventListener(ev, pre, { passive: true, once: true }); });
	});
	$$('.result-modal-overlay').forEach(function (overlay) {
		overlay.addEventListener('click', function (e) { if (e.target === overlay) { W.closeModal(overlay.id); } });
	});
	D.addEventListener('keydown', function (e) {
		if (e.key === 'Escape') { $$('.result-modal-overlay.active').forEach(function (m) { W.closeModal(m.id); }); }
	});

	/* ============================================================ efekty przewijania */
	var heroBg = $('[data-hero-bg]');
	var hero = $('.hero');
	var aboutPh = $('.u-about__ph');
	var aboutImg = aboutPh ? $('img', aboutPh) : null;
	var parEls = $$('[data-par]');
	var vgrow = $('[data-vgrow]');

	function updateHero(y) {
		if (!heroBg || !hero) { return; }
		var h = hero.offsetHeight || vh;
		if (y > h) { return; }
		heroBg.style.transform = 'translate3d(0,' + (y * 0.28).toFixed(1) + 'px,0)';
	}
	function updateAbout() {
		if (!aboutImg) { return; }
		var r = aboutPh.getBoundingClientRect();
		if (r.bottom < -100 || r.top > vh + 100) { return; }
		var p = clamp((vh - r.top) / (vh + r.height), 0, 1); // 0 → 1 przez cały przejazd
		aboutImg.style.transform = 'translate3d(0,' + ((p - 0.5) * -4).toFixed(2) + '%,0) scale(1.06)';
	}
	function updatePar() {
		// zdjęcia usług płyną w kadrze, każde z inną siłą (data-par = px na pełen przejazd)
		parEls.forEach(function (f) {
			var r = f.getBoundingClientRect();
			if (r.bottom < -80 || r.top > vh + 80) { return; }
			var img = f.querySelector('img');
			if (!img) { return; }
			var p = clamp((r.top + r.height / 2 - vh / 2) / vh, -1, 1);
			img.style.transform = 'translate3d(0,' + (p * (+f.getAttribute('data-par') || 60)).toFixed(1) + 'px,0) scale(1.16)';
		});
	}
	function updateVideo() {
		if (!vgrow) { return; }
		var r = vgrow.getBoundingClientRect();
		if (r.top > vh || r.bottom < 0) { return; }
		var p = clamp((vh - r.top) / (vh * 0.75), 0, 1);
		var e = 1 - Math.pow(1 - p, 2);
		vgrow.style.setProperty('--g', e.toFixed(3));
	}

	var ticking = false;
	function frame() {
		ticking = false;
		var y = W.pageYOffset;
		if (nav) { nav.classList.toggle('scrolled', y > 50); }
		if (!fx) { return; }
		updateHero(y);
		updateAbout();
		updatePar();
		updateSteps();
		updateVideo();
	}
	function onScroll() { if (!ticking) { ticking = true; raf(frame); } }
	W.addEventListener('scroll', onScroll, { passive: true });
	function relayout() { vh = W.innerHeight || H.clientHeight; layoutSteps(); layoutRev(); onScroll(); }
	var rzT = null;
	W.addEventListener('resize', function () { clearTimeout(rzT); rzT = setTimeout(relayout, 120); }, { passive: true });
	W.addEventListener('load', relayout);
	if (D.fonts && D.fonts.ready) { D.fonts.ready.then(relayout); }
	layoutSteps();
	layoutRev();
	frame();

	W.__unikatReady = true;
})();
