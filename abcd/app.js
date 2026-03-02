(() => {
  const STORAGE_KEY = "donationQuestCampaigns";

  /** @typedef {{ id: string, title: string, recipient: string, recipientDetails?: string, requiredAmount: number, donors: { name: string, details?: string, amount: number, time: string }[] }} Campaign */

  /** @type {Campaign[]} */
  let campaigns = [];
  let isManageMode = false;
  let currentFilter = "all"; // all | active | completed

  const formatCurrency = (value) => {
    if (isNaN(value)) return "₹0";
    return "₹" + value.toLocaleString(undefined, { maximumFractionDigits: 2 });
  };

  const escapeHtml = (str) => {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  };

  const loadState = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map((c) => ({
        id: String(c.id || ""),
        title: c.title || "",
        recipient: c.recipient || "",
        recipientDetails: c.recipientDetails || "",
        requiredAmount: typeof c.requiredAmount === "number" ? c.requiredAmount : Number(c.requiredAmount) || 0,
        donors: Array.isArray(c.donors)
          ? c.donors.map((d) => ({
              name: d.name || "",
              details: d.details || "",
              amount: typeof d.amount === "number" ? d.amount : Number(d.amount) || 0,
              time: d.time || new Date().toISOString(),
            }))
          : [],
      }));
    } catch {
      return [];
    }
  };

  const saveState = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(campaigns));
    } catch {
      // ignore
    }
  };

  const getTotalDonated = (campaign) =>
    campaign.donors.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);

  const isCampaignCompleted = (campaign) => {
    if (!campaign.requiredAmount || campaign.requiredAmount <= 0) return false;
    return getTotalDonated(campaign) >= campaign.requiredAmount;
  };

  const byCreatedTime = (a, b) => {
    const aTime = a.createdAt || a.id;
    const bTime = b.createdAt || b.id;
    return aTime < bTime ? 1 : -1;
  };

  const generateId = () => "cmp-" + Date.now().toString(36) + "-" + Math.random().toString(16).slice(2);

  const state = {
    elements: {},
  };

  const cacheElements = () => {
    state.elements.app = document.querySelector(".app");
    state.elements.activeCampaignCount = document.getElementById("activeCampaignCount");
    state.elements.manageModeLabel = document.getElementById("manageModeLabel");
    state.elements.campaignList = document.getElementById("campaignList");
    state.elements.emptyState = document.getElementById("emptyState");
    state.elements.campaignForm = document.getElementById("campaignForm");
    state.elements.campaignId = document.getElementById("campaignId");
    state.elements.campaignTitle = document.getElementById("campaignTitle");
    state.elements.campaignRecipient = document.getElementById("campaignRecipient");
    state.elements.campaignRecipientDetails =
      document.getElementById("campaignRecipientDetails");
    state.elements.campaignRequiredAmount =
      document.getElementById("campaignRequiredAmount");
    state.elements.toggleManageButton = document.getElementById("toggleManageButton");
    state.elements.filterAll = document.getElementById("filterAll");
    state.elements.filterActive = document.getElementById("filterActive");
    state.elements.filterCompleted = document.getElementById("filterCompleted");

    // Donation modal
    state.elements.donationModal = document.getElementById("donationModal");
    state.elements.donationForm = document.getElementById("donationForm");
    state.elements.donationCampaignId = document.getElementById("donationCampaignId");
    state.elements.donorName = document.getElementById("donorName");
    state.elements.donorDetails = document.getElementById("donorDetails");
    state.elements.donorAmount = document.getElementById("donorAmount");
    state.elements.donationModalTitle = document.getElementById("donationModalTitle");
    state.elements.closeDonationModalButton = document.getElementById(
      "closeDonationModalButton"
    );
    state.elements.cancelDonationButton =
      document.getElementById("cancelDonationButton");
  };

  const setFilter = (filter) => {
    currentFilter = filter;
    const { filterAll, filterActive, filterCompleted } = state.elements;
    [filterAll, filterActive, filterCompleted].forEach((btn) => {
      if (!btn) return;
      btn.classList.remove("active");
      btn.setAttribute("aria-pressed", "false");
    });
    let activeBtn = null;
    if (filter === "active") activeBtn = filterActive;
    else if (filter === "completed") activeBtn = filterCompleted;
    else activeBtn = filterAll;
    if (activeBtn) {
      activeBtn.classList.add("active");
      activeBtn.setAttribute("aria-pressed", "true");
    }
    renderCampaigns();
  };

  const renderCampaigns = () => {
    const {
      campaignList,
      emptyState,
      activeCampaignCount,
      manageModeLabel,
    } = state.elements;
    if (!campaignList || !emptyState) return;

    if (!campaigns.length) {
      emptyState.style.display = "block";
      campaignList.innerHTML = "";
      if (activeCampaignCount) activeCampaignCount.textContent = "0";
      return;
    }

    emptyState.style.display = "none";

    let filtered = campaigns.slice();
    if (currentFilter === "active") {
      filtered = filtered.filter((c) => !isCampaignCompleted(c));
    } else if (currentFilter === "completed") {
      filtered = filtered.filter((c) => isCampaignCompleted(c));
    }
    filtered.sort(byCreatedTime);

    if (activeCampaignCount) {
      activeCampaignCount.textContent = String(filtered.length);
    }
    if (manageModeLabel) {
      manageModeLabel.textContent = isManageMode ? "On" : "Off";
    }

    const cardsHtml = filtered
      .map((campaign) => {
        const total = getTotalDonated(campaign);
        const required = campaign.requiredAmount || 0;
        const percent = required > 0 ? Math.min(100, Math.round((total / required) * 100)) : 0;
        const completed = isCampaignCompleted(campaign);

        const donorCount = campaign.donors.length;
        const donorSummary =
          donorCount === 0
            ? "No donors yet. Be the first hero!"
            : `${donorCount} donor${donorCount > 1 ? "s" : ""} joined this mission.`;

        const overText =
          required > 0 && total > required
            ? ` Goal exceeded by ${formatCurrency(total - required)}.`
            : "";

        const donorsListHtml =
          donorCount === 0
            ? `<li class="donor-item donor-item-empty">No donations recorded yet.</li>`
            : campaign.donors
                .map((d, index) => {
                  const dateShort = d.time ? new Date(d.time).toLocaleDateString() : "";
                  const manageControls = isManageMode
                    ? `<button type="button" class="pill-btn pill-btn-danger" data-action="delete-donor" data-campaign-id="${campaign.id}" data-donor-index="${index}">Remove</button>`
                    : "";
                  return `
              <li class="donor-item">
                <div class="donor-main">
                  <span class="donor-name-text">${escapeHtml(d.name || "Anonymous")}</span>
                  <span class="donor-amount">${formatCurrency(d.amount || 0)}</span>
                </div>
                ${
                  d.details
                    ? `<div class="donor-details-text">${escapeHtml(d.details)}</div>`
                    : ""
                }
                <div class="donor-meta">
                  <span class="donor-date">${dateShort}</span>
                  ${manageControls}
                </div>
              </li>
            `;
                })
                .join("");

        const manageHtml = isManageMode
          ? `
          <button type="button" class="inline-btn secondary-inline" data-action="edit-campaign" data-id="${campaign.id}">
            Edit
          </button>
          <button type="button" class="inline-btn danger-inline" data-action="delete-campaign" data-id="${campaign.id}">
            Delete
          </button>
        `
          : "";

        return `
        <article class="campaign-card" data-id="${campaign.id}">
          <div class="campaign-header">
            <div class="campaign-names">
              <span class="donor-label">Mission</span>
              <span class="donor-name">${escapeHtml(campaign.title || "Untitled mission")}</span>
              <span class="recipient-name">To: ${escapeHtml(
                campaign.recipient || "Unknown recipient"
              )}</span>
              ${
                campaign.recipientDetails
                  ? `<span class="recipient-details">${escapeHtml(
                      campaign.recipientDetails
                    )}</span>`
                  : ""
              }
            </div>
            <span class="status-tag ${
              completed ? "status-completed" : "status-in-progress"
            }">
              ${completed ? "Completed" : "In progress"}
            </span>
          </div>

          <div class="amount-row">
            <span>Required</span>
            <strong>${formatCurrency(required)}</strong>
          </div>
          <div class="amount-row">
            <span>Total donated</span>
            <strong>${formatCurrency(total)}</strong>
          </div>

          <div class="progress-wrapper">
            <div class="progress-label-row">
              <span>Mission progress</span>
              <span>${percent}%</span>
            </div>
            <div class="progress-bar" aria-hidden="true">
              <div class="progress-fill ${completed ? "completed" : ""}" style="width: ${
          percent || 0
        }%"></div>
            </div>
          </div>

          <p class="quest-status-text">
            ${donorSummary}${overText}
          </p>

          <div class="donor-list" aria-label="Donors for this mission">
            <ul>
              ${donorsListHtml}
            </ul>
          </div>

          <div class="card-actions">
            <button
              type="button"
              class="inline-btn"
              data-action="open-donation"
              data-id="${campaign.id}"
            >
              + Add donation
            </button>
            ${manageHtml}
          </div>
        </article>
      `;
      })
      .join("");

    campaignList.innerHTML = cardsHtml;
  };

  const resetCampaignForm = () => {
    const {
      campaignForm,
      campaignId,
      campaignTitle,
      campaignRecipient,
      campaignRequiredAmount,
      saveCampaignButton,
    } = {
      ...state.elements,
      saveCampaignButton: document.getElementById("saveCampaignButton"),
    };
    if (!campaignForm) return;
    if (campaignId) campaignId.value = "";
    if (campaignTitle) campaignTitle.value = "";
    if (campaignRecipient) campaignRecipient.value = "";
     if (state.elements.campaignRecipientDetails)
      state.elements.campaignRecipientDetails.value = "";
    if (campaignRequiredAmount) campaignRequiredAmount.value = "";
    if (saveCampaignButton) saveCampaignButton.textContent = "Create mission";
  };

  const openDonationModal = (campaignId) => {
    const { donationModal, donationCampaignId, donorName, donorDetails, donorAmount } =
      state.elements;
    if (!donationModal || !donationCampaignId || !donorName || !donorAmount) return;
    donationCampaignId.value = campaignId;
    donorName.value = "";
    if (donorDetails) donorDetails.value = "";
    donorAmount.value = "";
    donationModal.classList.remove("hidden");
    donorName.focus();
  };

  const closeDonationModal = () => {
    const { donationModal } = state.elements;
    if (!donationModal) return;
    donationModal.classList.add("hidden");
  };

  const createCampaign = ({ title, recipient, recipientDetails, requiredAmount }) => {
    const id = generateId();
    const campaign = {
      id,
      title: title.trim(),
      recipient: recipient.trim(),
      recipientDetails: recipientDetails.trim(),
      requiredAmount,
      donors: [],
      createdAt: new Date().toISOString(),
    };
    campaigns.push(campaign);
    saveState();
    renderCampaigns();
  };

  const updateCampaign = (id, { title, recipient, recipientDetails, requiredAmount }) => {
    const campaign = campaigns.find((c) => c.id === id);
    if (!campaign) return;
    campaign.title = title.trim();
    campaign.recipient = recipient.trim();
    campaign.recipientDetails = recipientDetails.trim();
    campaign.requiredAmount = requiredAmount;
    saveState();
    renderCampaigns();
  };

  const deleteCampaign = (id) => {
    campaigns = campaigns.filter((c) => c.id !== id);
    saveState();
    renderCampaigns();
  };

  const addDonation = (campaignId, { name, details, amount }) => {
    const campaign = campaigns.find((c) => c.id === campaignId);
    if (!campaign) return;
    campaign.donors.push({
      name: name.trim() || "Anonymous",
      details: details.trim(),
      amount,
      time: new Date().toISOString(),
    });
    saveState();
    renderCampaigns();
  };

  const deleteDonation = (campaignId, donorIndex) => {
    const campaign = campaigns.find((c) => c.id === campaignId);
    if (!campaign) return;
    if (donorIndex < 0 || donorIndex >= campaign.donors.length) return;
    campaign.donors.splice(donorIndex, 1);
    saveState();
    renderCampaigns();
  };

  const toggleManageMode = () => {
    isManageMode = !isManageMode;
    renderCampaigns();
  };

  const handleCampaignFormSubmit = (event) => {
    event.preventDefault();
    const {
      campaignId,
      campaignTitle,
      campaignRecipient,
      campaignRecipientDetails,
      campaignRequiredAmount,
    } = state.elements;
    if (!campaignTitle || !campaignRecipient || !campaignRequiredAmount) return;

    const title = campaignTitle.value.trim();
    const recipient = campaignRecipient.value.trim();
    const recipientDetails = campaignRecipientDetails
      ? campaignRecipientDetails.value.trim()
      : "";
    const requiredAmount = Number(campaignRequiredAmount.value);

    if (!title || !recipient || isNaN(requiredAmount) || requiredAmount < 0) {
      alert("Please enter valid values for mission title, recipient, and required amount.");
      return;
    }

    const existingId = campaignId && campaignId.value;
    if (existingId) {
      updateCampaign(existingId, { title, recipient, recipientDetails, requiredAmount });
    } else {
      createCampaign({ title, recipient, recipientDetails, requiredAmount });
    }
    resetCampaignForm();
  };

  const handleDonationFormSubmit = (event) => {
    event.preventDefault();
    const { donationCampaignId, donorName, donorDetails, donorAmount } = state.elements;
    if (!donationCampaignId || !donorName || !donorAmount) return;

    const campaignId = donationCampaignId.value;
    const name = donorName.value.trim();
    const details = donorDetails ? donorDetails.value.trim() : "";
    const amount = Number(donorAmount.value);

    if (!campaignId || isNaN(amount) || amount < 0) {
      alert("Please enter a valid donation amount (0 or more).");
      return;
    }

    addDonation(campaignId, { name, details, amount });
    closeDonationModal();
  };

  const handleCampaignListClick = (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const action = target.getAttribute("data-action");
    if (!action) return;

    const id = target.getAttribute("data-id") || target.getAttribute("data-campaign-id");

    if (action === "open-donation" && id) {
      openDonationModal(id);
      return;
    }

    if (action === "edit-campaign" && id) {
      const campaign = campaigns.find((c) => c.id === id);
      if (!campaign) return;
      const {
        campaignId,
        campaignTitle,
        campaignRecipient,
        campaignRecipientDetails,
        campaignRequiredAmount,
      } = state.elements;
      if (campaignId) campaignId.value = campaign.id;
      if (campaignTitle) campaignTitle.value = campaign.title;
      if (campaignRecipient) campaignRecipient.value = campaign.recipient;
      if (campaignRecipientDetails)
        campaignRecipientDetails.value = campaign.recipientDetails || "";
      if (campaignRequiredAmount)
        campaignRequiredAmount.value = String(campaign.requiredAmount || 0);
      const saveCampaignButton = document.getElementById("saveCampaignButton");
      if (saveCampaignButton) saveCampaignButton.textContent = "Update mission";
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    if (action === "delete-campaign" && id) {
      const confirmed = confirm(
        "Are you sure you want to delete this mission and all its donations?"
      );
      if (!confirmed) return;
      deleteCampaign(id);
      return;
    }

    if (action === "delete-donor") {
      const campaignId = target.getAttribute("data-campaign-id");
      const idx = target.getAttribute("data-donor-index");
      if (!campaignId || idx == null) return;
      const donorIndex = Number(idx);
      if (Number.isNaN(donorIndex)) return;
      deleteDonation(campaignId, donorIndex);
    }
  };

  const attachEventListeners = () => {
    const {
      campaignForm,
      toggleManageButton,
      campaignList,
      filterAll,
      filterActive,
      filterCompleted,
      donationForm,
      closeDonationModalButton,
      cancelDonationButton,
      donationModal,
    } = state.elements;

    if (campaignForm) {
      campaignForm.addEventListener("submit", handleCampaignFormSubmit);
    }

    if (toggleManageButton) {
      toggleManageButton.addEventListener("click", () => {
        toggleManageMode();
      });
    }

    if (campaignList) {
      campaignList.addEventListener("click", handleCampaignListClick);
    }

    if (filterAll) {
      filterAll.addEventListener("click", () => setFilter("all"));
    }
    if (filterActive) {
      filterActive.addEventListener("click", () => setFilter("active"));
    }
    if (filterCompleted) {
      filterCompleted.addEventListener("click", () => setFilter("completed"));
    }

    if (donationForm) {
      donationForm.addEventListener("submit", handleDonationFormSubmit);
    }

    if (closeDonationModalButton) {
      closeDonationModalButton.addEventListener("click", () => {
        closeDonationModal();
      });
    }
    if (cancelDonationButton) {
      cancelDonationButton.addEventListener("click", () => {
        closeDonationModal();
      });
    }
    if (donationModal) {
      donationModal.addEventListener("click", (event) => {
        const target = event.target;
        if (target instanceof HTMLElement && target.hasAttribute("data-close-modal")) {
          closeDonationModal();
        }
      });
    }
  };

  document.addEventListener("DOMContentLoaded", () => {
    cacheElements();
    campaigns = loadState();
    renderCampaigns();
    attachEventListeners();
  });
})();

