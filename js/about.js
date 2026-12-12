document.addEventListener("DOMContentLoaded", () => {
  const teamSection = document.getElementById("our-team");
  const teamHeading = document.getElementById("team-heading");
  const teamGrid = document.querySelector(".team-grid");
  const teamCards = Array.from(document.querySelectorAll(".team-card"));
  const heroImage = document.querySelector(".about-hero-media img");

  if (teamHeading && teamCards.length > 0) {
    const countBadge = document.createElement("span");
    countBadge.className = "badge";
    countBadge.style.marginLeft = "10px";
    countBadge.textContent = `${teamCards.length} Members`;
    teamHeading.appendChild(countBadge);
  }

  let detailPanel = null;
  if (teamSection && teamGrid) {
    detailPanel = document.createElement("div");
    detailPanel.id = "team-member-detail";
    detailPanel.style.marginTop = "18px";
    detailPanel.style.padding = "16px 20px";
    detailPanel.style.borderRadius = "14px";
    detailPanel.style.background = "#f4f8ff";
    detailPanel.style.border = "1px solid #d6e6fb";
    detailPanel.style.display = "none";
    detailPanel.style.alignItems = "center";
    detailPanel.style.justifyContent = "space-between";
    detailPanel.style.gap = "12px";
    detailPanel.style.flexWrap = "wrap";
    teamSection.appendChild(detailPanel);
  }

  function selectTeamCard(card) {
    const isAlreadySelected = card.classList.contains("is-selected");

    teamCards.forEach((c) => {
      c.classList.remove("is-selected");
      c.style.borderColor = "";
      c.style.boxShadow = "";
    });

    if (isAlreadySelected) {
      if (detailPanel) detailPanel.style.display = "none";
      return;
    }

    card.classList.add("is-selected");
    card.style.borderColor = "#1b63c8";
    card.style.boxShadow = "0 12px 28px rgba(27, 99, 200, .18)";

    if (detailPanel) {
      const name = card.querySelector("h3")?.textContent.trim() || "Team Member";
      const role = card.querySelector("p")?.textContent.trim() || "Contributor";

      detailPanel.innerHTML = "";
      const infoWrap = document.createElement("div");
      const title = document.createElement("strong");
      title.style.color = "#0f2a47";
      title.style.display = "block";
      title.textContent = name;

      const subtitle = document.createElement("span");
      subtitle.style.color = "#33455c";
      subtitle.style.fontSize = "14px";
      subtitle.textContent = `Role / ID: ${role} — Active contributor to the StudyFlow platform.`;

      infoWrap.appendChild(title);
      infoWrap.appendChild(subtitle);

      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "btn-secondary";
      closeBtn.textContent = "Close";
      closeBtn.addEventListener("click", () => {
        card.classList.remove("is-selected");
        card.style.borderColor = "";
        card.style.boxShadow = "";
        detailPanel.style.display = "none";
      });

      detailPanel.appendChild(infoWrap);
      detailPanel.appendChild(closeBtn);
      detailPanel.style.display = "flex";
    }
  }

  teamCards.forEach((card) => {
    card.style.cursor = "pointer";
    card.setAttribute("tabindex", "0");
    card.setAttribute("role", "button");

    card.addEventListener("click", () => selectTeamCard(card));
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        selectTeamCard(card);
      }
    });

    card.addEventListener("mousemove", (e) => {
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      card.style.transform = `perspective(700px) rotateX(${(-y * 8).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg) translateY(-6px)`;
    });

    card.addEventListener("mouseleave", () => {
      card.style.transform = "";
    });
  });

  if (heroImage) {
    const heroBox = heroImage.closest(".about-hero");
    if (heroBox) {
      heroBox.addEventListener("mousemove", (e) => {
        const rect = heroBox.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width - 0.5) * 14;
        const y = ((e.clientY - rect.top) / rect.height - 0.5) * 14;
        heroImage.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      });
      heroBox.addEventListener("mouseleave", () => {
        heroImage.style.transform = "";
      });
    }
  }
});
