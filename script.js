/* Md Himayet Gani — lightweight, accessible interactions */
(() => {
  "use strict";

  const menuToggle = document.getElementById("menuToggle");
  const primaryNav = document.getElementById("primaryNav");

  if (menuToggle && primaryNav) {
    const closeMenu = () => {
      primaryNav.classList.remove("is-open");
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute("aria-label", "Open navigation");
    };

    menuToggle.addEventListener("click", () => {
      const open = menuToggle.getAttribute("aria-expanded") !== "true";
      primaryNav.classList.toggle("is-open", open);
      menuToggle.setAttribute("aria-expanded", String(open));
      menuToggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
    });

    primaryNav.querySelectorAll("a").forEach((link) => link.addEventListener("click", closeMenu));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeMenu();
    });
    document.addEventListener("click", (event) => {
      if (!primaryNav.contains(event.target) && !menuToggle.contains(event.target)) closeMenu();
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth > 760) closeMenu();
    });
  }

  const year = document.getElementById("currentYear");
  if (year) year.textContent = String(new Date().getFullYear());

  // Project categories and live search work together.
  const projectCards = Array.from(document.querySelectorAll(".project-card"));
  const filterButtons = Array.from(document.querySelectorAll("[data-filter]"));
  const searchInput = document.getElementById("projectSearch");
  const projectCount = document.getElementById("projectCount");
  let activeFilter = "all";

  const updateProjects = () => {
    const query = (searchInput?.value || "").trim().toLowerCase();
    let visible = 0;

    projectCards.forEach((card) => {
      const categories = (card.dataset.category || "").split(/\s+/);
      const text = card.textContent.toLowerCase();
      const categoryMatch = activeFilter === "all" || categories.includes(activeFilter);
      const searchMatch = !query || text.includes(query);
      const show = categoryMatch && searchMatch;
      card.hidden = !show;
      if (show) visible += 1;
    });

    if (projectCount) {
      projectCount.textContent = visible === projectCards.length && activeFilter === "all" && !query
        ? "Showing all 5 projects"
        : "Showing " + visible + " of " + projectCards.length + " projects";
    }
  };

  filterButtons.forEach((button) => {
    button.addEventListener("click", () => {
      activeFilter = button.dataset.filter || "all";
      filterButtons.forEach((item) => {
        const selected = item === button;
        item.classList.toggle("is-active", selected);
        item.setAttribute("aria-pressed", String(selected));
      });
      updateProjects();
    });
  });
  if (searchInput) searchInput.addEventListener("input", updateProjects);

  // "/" focuses project search unless the visitor is already typing in a field.
  document.addEventListener("keydown", (event) => {
    const target = event.target;
    const typing = target instanceof HTMLElement &&
      (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
    if (event.key === "/" && !typing && searchInput) {
      event.preventDefault();
      searchInput.focus();
    }
    if (event.key === "Escape" && searchInput === document.activeElement && searchInput) {
      searchInput.value = "";
      searchInput.blur();
      updateProjects();
    }
  });

  // Copy email with a fallback for browsers that do not grant clipboard access.
  const copyButton = document.getElementById("copyEmail");
  if (copyButton) {
    copyButton.addEventListener("click", async () => {
      const email = copyButton.dataset.email || "";
      const label = copyButton.querySelector("span");
      if (!email || !label) return;
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(email);
        } else {
          const field = document.createElement("textarea");
          field.value = email;
          field.setAttribute("readonly", "");
          field.style.position = "fixed";
          field.style.opacity = "0";
          document.body.appendChild(field);
          field.select();
          const copied = document.execCommand("copy");
          field.remove();
          if (!copied) throw new Error("Clipboard unavailable");
        }
        label.textContent = "Copied";
        copyButton.setAttribute("aria-label", "Email address copied");
        window.setTimeout(() => {
          label.textContent = "Copy email";
          copyButton.setAttribute("aria-label", "Copy email address");
        }, 1800);
      } catch (error) {
        label.textContent = "Select email";
        copyButton.setAttribute("aria-label", email);
      }
    });
  }

  // Add progressive reveal only after the observer is ready.
  const revealTargets = document.querySelectorAll(
    ".hero-copy, .hero-art, .section-heading, .about-note, .about-text, " +
    ".project-card, .approach-card, .interest-card, .experience-card, " +
    ".learning-intro, .learning-row, .contact-panel"
  );
  const reduceMotion = window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (!reduceMotion && "IntersectionObserver" in window) {
    revealTargets.forEach((element, index) => {
      element.classList.add("reveal-item");
      element.style.setProperty("--reveal-delay", String((index % 3) * 55) + "ms");
    });
    const revealObserver = new IntersectionObserver((entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: "0px 0px -28px 0px" });
    revealTargets.forEach((element) => revealObserver.observe(element));
    document.documentElement.classList.add("js-ready");
  } else {
    revealTargets.forEach((element) => element.classList.add("is-visible"));
  }

  // Reading progress at the top edge.
  const progress = document.createElement("div");
  progress.className = "scroll-progress";
  progress.setAttribute("aria-hidden", "true");
  const fill = document.createElement("span");
  progress.appendChild(fill);
  document.body.appendChild(progress);

  let progressTicking = false;
  const updateProgress = () => {
    if (progressTicking) return;
    progressTicking = true;
    window.requestAnimationFrame(() => {
      const height = document.documentElement.scrollHeight - window.innerHeight;
      const ratio = height > 0 ? window.scrollY / height : 0;
      fill.style.transform = "scaleX(" + Math.min(1, Math.max(0, ratio)) + ")";
      progressTicking = false;
    });
  };
  window.addEventListener("scroll", updateProgress, { passive: true });
  window.addEventListener("resize", updateProgress);
  updateProgress();

  // Highlight the active page section in navigation.
  if ("IntersectionObserver" in window && primaryNav) {
    const links = Array.from(primaryNav.querySelectorAll('a[href^="#"]'));
    const sectionObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const href = "#" + entry.target.id;
        links.forEach((link) => {
          if (link.getAttribute("href") === href) link.setAttribute("aria-current", "location");
          else link.removeAttribute("aria-current");
        });
      });
    }, { rootMargin: "-25% 0px -65% 0px" });

    document.querySelectorAll("main section[id]").forEach((section) => sectionObserver.observe(section));
  }

  updateProjects();
})();