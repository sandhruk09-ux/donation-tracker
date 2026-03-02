"use strict";

// ----- Data model -----

/**
 * Represents a single donation campaign / quest.
 * @typedef {Object} DonationCampaign
 * @property {string} id
 * @property {string} donorName
 * @property {string} recipientName
 * @property {number} totalDonated
 * @property {number} requiredAmount
 * @property {"In Progress" | "Completed"} status
 */

/** @type {DonationCampaign[]} */
let campaigns = [
  {
    id: "c1",
    donorName: "Player One",
    recipientName: "Community Library",
    totalDonated: 1500,
    requiredAmount: 3000,
    status: "In Progress",
  },
  {
    id: "c2",
    donorName: "Guild Alpha",
    recipientName: "Children's Hospital",
    totalDonated: 5000,
    requiredAmount: 5000,
    status: "Completed",
  },
  {
    id: "c3",
    donorName: "SpeedRunner",
    recipientName: "Animal Shelter",
    totalDonated: 800,
    requiredAmount: 2000,
    status: "In Progress",
  },
];

let currentFilter = "all";

// ----- Helpers -----

/**
 * Computes progress percentage 0-100.
 * @param {DonationCampaign} campaign
 */
function computeProgress(campaign) {
  if (!campaign.requiredAmount) return 0;
  const raw = (campaign.totalDonated / campaign.requiredAmount) * 100;
  return Math.max(0, Math.min(100, Math.round(raw)));
}

/**
 * Formats a number as INR-style currency without decimals.
 * Simple implementation for demo purposes.
 */
function formatCurrency(amount) {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  } catch (e) {
    return `₹${amount.toLocaleString("en-IN", {
      maximumFractionDigits: 0,
    })}`;
  }
}

/**
 * Computes aggregated stats for HUD.
 */
function computeStats(campaignsList) {
  const totalCampaigns = campaignsList.length;
  let totalDonated = 0;
  let totalRequired = 0;
  for (const c of campaignsList) {
    totalDonated += c.totalDonated;
    totalRequired += c.requiredAmount;
  }
  const overallProgress =
    totalRequired > 0
      ? Math.round((totalDonated / totalRequired) * 100)
      : 0;

  return { totalCampaigns, totalDonated, totalRequired, overallProgress };
}

// ----- Rendering -----

function renderDashboard() {
  const filtered = campaigns.filter((c) => {
    if (currentFilter === "completed") return c.status === "Completed";
    if (currentFilter === "in-progress") return c.status === "In Progress";
    return true;
  });

  renderHud(computeStats(campaigns));
  renderCampaigns(filtered);
}

function renderHud(stats) {
  const totalCampaignsEl = document.getElementById("stat-total-campaigns");
  const totalDonatedEl = document.getElementById("stat-total-donated");
  const overallProgressEl = document.getElementById("stat-overall-progress");

  if (totalCampaignsEl)
    totalCampaignsEl.textContent = String(stats.totalCampaigns);
  if (totalDonatedEl)
    totalDonatedEl.textContent = formatCurrency(stats.totalDonated);
  if (overallProgressEl)
    overallProgressEl.textContent = `${stats.overallProgress}%`;
}

/**
 * Renders campaign cards.
 * @param {DonationCampaign[]} list
 */
function renderCampaigns(list) {
  const container = document.getElementById("campaign-list");
  if (!container) return;

  container.innerHTML = "";

  if (!list.length) {
    const emptyEl = document.createElement("p");
    emptyEl.textContent = "No quests found for this filter.";
    emptyEl.className = "quest-status-text";
    container.appendChild(emptyEl);
    return;
  }

  for (const campaign of list) {
    const progress = computeProgress(campaign);
    const remaining = Math.max(
      0,
      campaign.requiredAmount - campaign.totalDonated
    );

    const card = document.createElement("article");
    card.className = "campaign-card";
    card.setAttribute("data-id", campaign.id);

    card.innerHTML = `
      <div class="campaign-header">
        <div class="campaign-names">
          <span class="donor-label">Donor</span>
          <div class="donor-name">${escapeHtml(campaign.donorName)}</div>
          <div class="recipient-name">→ ${escapeHtml(
            campaign.recipientName
          )}</div>
        </div>
        <div class="status-tag ${
          campaign.status === "Completed"
            ? "status-completed"
            : "status-in-progress"
        }">
          ${campaign.status}
        </div>
      </div>

      <div class="amount-row">
        <span>Required: <strong>${formatCurrency(
          campaign.requiredAmount
        )}</strong></span>
        <span>Donated: <strong>${formatCurrency(
          campaign.totalDonated
        )}</strong></span>
      </div>
      <div class="amount-row">
        <span>Remaining: <strong>${formatCurrency(remaining)}</strong></span>
      </div>

      <div class="progress-wrapper">
        <div class="progress-label-row">
          <span>Quest Progress</span>
          <span>${progress}%</span>
        </div>
        <div class="progress-bar" role="progressbar"
             aria-valuemin="0"
             aria-valuemax="100"
             aria-valuenow="${progress}"
             aria-label="Donation quest progress for ${escapeHtml(
               campaign.recipientName
             )}">
          <div class="progress-fill ${
            campaign.status === "Completed" ? "completed" : ""
          }" style="width: ${progress}%"></div>
        </div>
      </div>

      <div class="card-actions">
        <form class="inline-form" data-id="${campaign.id}">
          <label class="sr-only" for="add-${campaign.id}">Add donated amount</label>
          <input
            id="add-${campaign.id}"
            type="number"
            min="1"
            step="1"
            class="inline-input"
            placeholder="+ amount"
          />
          <button type="submit" class="inline-btn">Boost</button>
        </form>
        <div class="quest-status-text">
          ${campaign.status === "Completed" ? "Quest completed!" : "Still in progress"}
        </div>
      </div>
    `;

    container.appendChild(card);
  }
}

// ----- Event wiring -----

function setupFormHandling() {
  const form = document.getElementById("add-donation-form");
  if (!form) return;

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const donorInput = document.getElementById("donor-name");
    const recipientInput = document.getElementById("recipient-name");
    const requiredInput = document.getElementById("required-amount");
    const donatedInput = document.getElementById("donated-amount");

    if (
      !donorInput ||
      !recipientInput ||
      !requiredInput ||
      !donatedInput
    ) {
      return;
    }

    const donorName = donorInput.value.trim();
    const recipientName = recipientInput.value.trim();
    const requiredAmount = Number(requiredInput.value);
    const donatedAmount = Number(donatedInput.value);

    if (!donorName || !recipientName) {
      alert("Please enter both donor and recipient names.");
      return;
    }
    if (!Number.isFinite(requiredAmount) || requiredAmount <= 0) {
      alert("Required amount must be a positive number.");
      return;
    }
    if (!Number.isFinite(donatedAmount) || donatedAmount < 0) {
      alert("Donated amount must be zero or positive.");
      return;
    }
    if (donatedAmount > requiredAmount) {
      alert("Donated amount cannot exceed the required amount.");
      return;
    }

    const newCampaign = {
      id: `c${Date.now()}`,
      donorName,
      recipientName,
      requiredAmount,
      totalDonated: donatedAmount,
      status: donatedAmount >= requiredAmount ? "Completed" : "In Progress",
    };

    campaigns.unshift(newCampaign);

    donorInput.value = "";
    recipientInput.value = "";
    requiredInput.value = "";
    donatedInput.value = "0";

    renderDashboard();
  });
}

function setupFilterButtons() {
  const buttons = document.querySelectorAll(".filter-btn");
  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const filterValue = btn.getAttribute("data-filter");
      if (!filterValue) return;
      currentFilter = filterValue;

      buttons.forEach((b) => {
        b.classList.toggle("active", b === btn);
        const pressed = b === btn;
        b.setAttribute("aria-pressed", String(pressed));
      });

      renderDashboard();
    });
  });
}

function setupInlineBoost() {
  const container = document.getElementById("campaign-list");
  if (!container) return;

  container.addEventListener("submit", (event) => {
    const target = event.target;
    if (!(target instanceof HTMLFormElement)) return;
    if (!target.classList.contains("inline-form")) return;

    event.preventDefault();
    const id = target.getAttribute("data-id");
    if (!id) return;

    const input = target.querySelector("input.inline-input");
    if (!(input instanceof HTMLInputElement)) return;

    const addAmount = Number(input.value);
    if (!Number.isFinite(addAmount) || addAmount <= 0) {
      alert("Enter a positive amount to boost this quest.");
      return;
    }

    const campaign = campaigns.find((c) => c.id === id);
    if (!campaign) return;

    const newTotal = campaign.totalDonated + addAmount;
    if (newTotal > campaign.requiredAmount) {
      alert("Total donated cannot exceed the required amount.");
      return;
    }

    campaign.totalDonated = newTotal;
    if (campaign.totalDonated >= campaign.requiredAmount) {
      campaign.status = "Completed";
    }

    input.value = "";
    renderDashboard();
  });
}

// ----- Utilities -----

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ----- Init -----

window.addEventListener("DOMContentLoaded", () => {
  setupFormHandling();
  setupFilterButtons();
  setupInlineBoost();
  renderDashboard();
});

