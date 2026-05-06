const FREE_VERSION = true;

const STORAGE_KEYS = {
  company: "genbaMiniFree.company",
  favorites: "genbaMiniFree.favorites",
  document: "genbaMiniFree.document",
  settings: "genbaMiniFree.settings",
  history: "genbaMiniFree.history"
};

const today = new Date().toISOString().slice(0, 10);

const defaultDocument = {
  docType: "estimate",
  customerType: "person",
  customerName: "",
  customerPostalCode: "",
  customerSuffix: "様",
  projectName: "",
  siteAddress: "",
  issueDate: today,
  documentNumber: "",
  estimateDueDate: "",
  paymentDueDate: "",
  staffName: "",
  documentNote: "",
  paymentTerms: "",
  workPeriod: "",
  deliveryPlace: "",
  discount: 0,
  expense: 0,
  welfareFee: 0,
  showWelfare: true,
  showSeal: true,
  showFax: true,
  showBank: true,
  items: []
};

const defaultCompany = {
  companyName: "サンプル内装",
  representative: "山本 太郎",
  postalCode: "000-0000",
  companyAddress: "東京都〇〇区〇〇 1-2-3",
  phone: "03-0000-0000",
  fax: "03-0000-0001",
  email: "sample@example.com",
  invoiceNumber: "T0000000000000",
  logo: "",
  bankInfo: "〇〇銀行 〇〇支店 普通 1234567 サンプルナイソウ"
};

const defaultSettings = {
  taxRate: 10,
  rounding: "floor",
  favoriteFilter: "all"
};

const presetItems = [
  { category: "内装", name: "クロス貼替", desc: "量産クロス 既存めくり・下地処理含む", calc: "area", qty: 10, unit: "㎡", unitPrice: 1350, note: "" },
  { category: "内装", name: "CF床貼替", desc: "クッションフロア 既存撤去含む", calc: "area", qty: 4, unit: "㎡", unitPrice: 4200, note: "" },
  { category: "内装", name: "ソフト巾木交換", desc: "既存撤去・新規取付", calc: "qty", qty: 10, unit: "m", unitPrice: 650, note: "" },
  { category: "処分", name: "撤去処分費", desc: "発生材の搬出・処分", calc: "fixed", unit: "式", amount: 8000, note: "" },
  { category: "諸経費", name: "養生費", desc: "共用部・作業範囲の養生", calc: "fixed", unit: "式", amount: 5000, note: "" },
  { category: "諸経費", name: "現場諸経費", desc: "運搬・駐車場・消耗品など", calc: "fixed", unit: "式", amount: 10000, note: "" }
];

let state = {
  document: loadValue(STORAGE_KEYS.document, defaultDocument),
  company: structuredClone(defaultCompany),
  favorites: [],
  settings: loadValue(STORAGE_KEYS.settings, defaultSettings),
  history: loadValue(STORAGE_KEYS.history, [])
};

const itemTemplate = document.querySelector("#itemTemplate");
const itemsList = document.querySelector("#itemsList");
const favoritesList = document.querySelector("#favoritesList");
const historyList = document.querySelector("#historyList");
const presetList = document.querySelector("#presetList");
const preview = document.querySelector("#documentPreview");
const previewModal = document.querySelector("#previewModal");
const closePreviewButton = document.querySelector("#closePreview");
let lastFocusedElement = null;
let editingFavoriteId = null;

function loadValue(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    if (!saved) return structuredClone(fallback);
    const parsed = JSON.parse(saved);
    return Array.isArray(fallback) ? parsed : { ...fallback, ...parsed };
  } catch {
    return structuredClone(fallback);
  }
}

function saveAll() {
  ensureDocumentItems();
  normalizeDocumentCustomer();
  normalizeFavorites();
  normalizeHistory();
  localStorage.setItem(STORAGE_KEYS.document, JSON.stringify(state.document));
  localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(state.settings));
  localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(state.history));
}

function showPaidFeatureMessage(message = "この機能は有料版でのみご利用いただけます。") {
  showBackupMessage(message);
  showHistoryMessage(message);
}

function normalizeDocumentCustomer() {
  if (state.document.customerType === "company") {
    state.document.customerSuffix = "御中";
  } else if (state.document.customerSuffix === "御中") {
    state.document.customerSuffix = "様";
  }
}

function yen(value) {
  return `${Number(value || 0).toLocaleString("ja-JP")}円`;
}

function numberValue(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
}

function roundAmount(value) {
  if (state.settings.rounding === "ceil") return Math.ceil(value);
  if (state.settings.rounding === "round") return Math.round(value);
  return Math.floor(value);
}

function blankItem() {
  return {
    id: crypto.randomUUID(),
    category: "内装",
    name: "",
    desc: "",
    calc: "qty",
    qty: 1,
    width: "",
    height: "",
    unit: "",
    unitPrice: "",
    material: "",
    laborCost: "",
    amount: "",
    note: ""
  };
}

function itemFromPreset(preset) {
  return {
    ...blankItem(),
    ...preset,
    id: crypto.randomUUID()
  };
}

function ensureDocumentItems() {
  if (!Array.isArray(state.document.items)) {
    state.document.items = [];
  }
  if (!state.document.items.length) {
    state.document.items.push(blankItem());
  }
  state.document.items = state.document.items.map((item) => ({ ...blankItem(), ...item, id: item.id || crypto.randomUUID() }));
}

function normalizeFavorites() {
  if (!Array.isArray(state.favorites)) {
    state.favorites = [];
  }
  state.favorites = state.favorites.map((item) => ({ ...blankItem(), ...item, id: item.id || crypto.randomUUID() }));
}

function normalizeHistory() {
  if (!Array.isArray(state.history)) {
    state.history = [];
  }
  state.history = state.history.map((record) => ({
    ...record,
    id: record.id || crypto.randomUUID(),
    items: Array.isArray(record.items) ? record.items.map((item) => ({ ...blankItem(), ...item, id: item.id || crypto.randomUUID() })) : []
  }));
}

function itemSignature(item) {
  return [
    item.category || "",
    item.name || "",
    item.desc || "",
    item.calc || "",
    item.unit || "",
    numberValue(item.unitPrice),
    numberValue(item.amount),
    numberValue(item.material),
    numberValue(item.laborCost)
  ].join("|").toLowerCase();
}

function calcItemAmount(item) {
  const qty = numberValue(item.qty);
  const width = numberValue(item.width);
  const height = numberValue(item.height);
  const unitPrice = numberValue(item.unitPrice);
  const material = numberValue(item.material);
  const laborCost = numberValue(item.laborCost);
  const amount = numberValue(item.amount);

  if (item.calc === "size") return roundAmount(width * height * unitPrice);
  if (item.calc === "materialLabor") return roundAmount(material + laborCost);
  if (item.calc === "fixed" || item.calc === "other") return roundAmount(amount);
  return roundAmount(qty * unitPrice);
}

function itemQuantityForPreview(item) {
  if (item.calc === "size") {
    const area = numberValue(item.width) * numberValue(item.height);
    return area ? `${roundAmount(area * 100) / 100}` : "";
  }
  if (item.calc === "materialLabor" || item.calc === "fixed" || item.calc === "other") return "";
  return item.qty || "";
}

function itemUnitForPreview(item) {
  if (item.calc === "size") return item.unit || "㎡";
  if (item.calc === "area") return item.unit || "㎡";
  if (item.calc === "labor") return item.unit || "人工";
  if (item.calc === "fixed") return item.unit || "式";
  if (item.calc === "other") return "";
  return item.unit || "";
}

function totals() {
  ensureDocumentItems();
  const subtotal = state.document.items.reduce((sum, item) => sum + calcItemAmount(item), 0);
  const discount = numberValue(state.document.discount);
  const expense = numberValue(state.document.expense);
  const welfare = state.document.showWelfare ? numberValue(state.document.welfareFee) : 0;
  const beforeTax = Math.max(0, subtotal - discount + expense + welfare);
  const tax = roundAmount(beforeTax * (numberValue(state.settings.taxRate) / 100));
  return {
    subtotal,
    discount,
    expense,
    welfare,
    beforeTax,
    tax,
    total: beforeTax + tax
  };
}

function setValue(id, value) {
  const el = document.querySelector(`#${id}`);
  if (!el) return;
  if (el.type === "checkbox") el.checked = Boolean(value);
  else el.value = value ?? "";
}

function bindInput(id, target, key, isNumber = false) {
  const el = document.querySelector(`#${id}`);
  const handleValue = () => {
    target[key] = isNumber ? numberValue(el.value) : el.value;
    if (key === "customerType") {
      target.customerSuffix = el.value === "company" ? "御中" : "様";
      setValue("customerSuffix", target.customerSuffix);
    }
    update();
  };
  el.addEventListener("input", handleValue);
  el.addEventListener("change", handleValue);
}

function bindCheckbox(id, target, key) {
  const el = document.querySelector(`#${id}`);
  el.addEventListener("change", () => {
    target[key] = el.checked;
    update();
  });
}

function initForm() {
  state.company = structuredClone(defaultCompany);
  state.favorites = [];
  normalizeDocumentCustomer();
  Object.keys(defaultDocument).forEach((key) => setValue(key, state.document[key]));
  Object.keys(defaultCompany).forEach((key) => {
    if (key !== "logo") setValue(key, state.company[key]);
  });
  setValue("taxRate", state.settings.taxRate);
  setValue("rounding", state.settings.rounding);
  setValue("favoriteFilter", state.settings.favoriteFilter);

  document.querySelectorAll("input[name='docType']").forEach((radio) => {
    radio.checked = radio.value === state.document.docType;
    radio.addEventListener("change", () => {
      state.document.docType = radio.value;
      update();
    });
  });

  [
    "customerType", "customerName", "customerPostalCode", "customerSuffix", "projectName", "siteAddress", "issueDate", "documentNumber",
    "estimateDueDate", "paymentDueDate", "staffName", "documentNote", "paymentTerms",
    "workPeriod", "deliveryPlace"
  ].forEach((id) => bindInput(id, state.document, id));

  ["discount", "expense", "welfareFee"].forEach((id) => bindInput(id, state.document, id, true));
  ["showWelfare", "showSeal", "showFax", "showBank"].forEach((id) => bindCheckbox(id, state.document, id));

  bindInput("taxRate", state.settings, "taxRate", true);
  bindInput("rounding", state.settings, "rounding");
  bindInput("favoriteFilter", state.settings, "favoriteFilter");

  [
    "companyName", "representative", "postalCode", "companyAddress", "phone",
    "fax", "email", "invoiceNumber", "bankInfo"
  ].forEach((id) => bindInput(id, state.company, id));

  document.querySelector("#logoInput").addEventListener("change", handleLogo);
  document.querySelector("#removeLogo").addEventListener("click", () => {
    if (!confirm("保存しているロゴ画像を削除しますか？")) return;
    state.company.logo = "";
    document.querySelector("#logoInput").value = "";
    update();
  });
  document.querySelector("#exportBackup").addEventListener("click", exportBackup);
  document.querySelector("#importBackup").addEventListener("change", importBackup);
  applyFreeVersionLocks();
}

function applyFreeVersionLocks() {
  if (!FREE_VERSION) return;

  document.querySelectorAll("#company input, #company textarea, #company select, #company button").forEach((element) => {
    element.disabled = true;
  });

  const logoInput = document.querySelector("#logoInput");
  if (logoInput) logoInput.value = "";

  const saveItemsButton = document.querySelector("#saveCurrentItems");
  if (saveItemsButton) saveItemsButton.textContent = "有料版で保存できます";

  document.querySelectorAll("#exportHistoryCsv, #exportDetailCsv").forEach((button) => {
    button.classList.add("locked-button");
    button.title = "CSV出力は有料版の機能です";
  });
}

function handleLogo(event) {
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    state.company.logo = reader.result;
    update();
  };
  reader.readAsDataURL(file);
}

function renderPresets() {
  presetList.innerHTML = "";
  presetItems.forEach((preset) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "preset-button";
    button.innerHTML = `${escapeHtml(preset.name)}<small>${escapeHtml(preset.category)} / ${yen(calcItemAmount(preset))}</small>`;
    button.addEventListener("click", () => {
      state.document.items.push(itemFromPreset(preset));
      update();
    });
    presetList.appendChild(button);
  });
}

function renderItems() {
  ensureDocumentItems();
  itemsList.innerHTML = "";

  state.document.items.forEach((item, index) => {
    const node = itemTemplate.content.firstElementChild.cloneNode(true);
    node.dataset.id = item.id;
    node.querySelector(".item-title").textContent = `明細 ${index + 1}`;
    node.querySelector(".item-category").value = item.category || "その他";
    node.querySelector(".item-name").value = item.name;
    node.querySelector(".item-desc").value = item.desc;
    node.querySelector(".item-calc").value = item.calc;
    node.querySelector(".item-qty").value = item.qty;
    node.querySelector(".item-width").value = item.width;
    node.querySelector(".item-height").value = item.height;
    node.querySelector(".item-unit").value = item.unit;
    node.querySelector(".item-unit-price").value = item.unitPrice;
    node.querySelector(".item-material").value = item.material;
    node.querySelector(".item-labor-cost").value = item.laborCost;
    node.querySelector(".item-amount").value = item.amount;
    node.querySelector(".item-note").value = item.note;
    node.querySelector(".item-total strong").textContent = yen(calcItemAmount(item));
    node.querySelector(".remove-item").disabled = state.document.items.length === 1;

    bindItem(node, item);
    applyCalcFields(node, item.calc);
    itemsList.appendChild(node);
  });
}

function bindItem(node, item) {
  const bindings = [
    [".item-category", "category"],
    [".item-name", "name"],
    [".item-desc", "desc"],
    [".item-calc", "calc"],
    [".item-qty", "qty"],
    [".item-width", "width"],
    [".item-height", "height"],
    [".item-unit", "unit"],
    [".item-unit-price", "unitPrice"],
    [".item-material", "material"],
    [".item-labor-cost", "laborCost"],
    [".item-amount", "amount"],
    [".item-note", "note"]
  ];

  bindings.forEach(([selector, key]) => {
    const field = node.querySelector(selector);
    const handleItemValue = () => {
      item[key] = field.value;
      if (key === "calc") {
        adjustDefaultsForCalc(item);
        renderItems();
        persistAndPreview();
        return;
      }
      node.querySelector(".item-total strong").textContent = yen(calcItemAmount(item));
      persistAndPreview();
    };
    field.addEventListener("input", handleItemValue);
    field.addEventListener("change", handleItemValue);
  });

  node.querySelector(".remove-item").addEventListener("click", () => {
    if (!confirm("この明細を削除しますか？")) return;
    state.document.items = state.document.items.filter((current) => current.id !== item.id);
    update();
  });
}

function adjustDefaultsForCalc(item) {
  if (item.calc === "area") item.unit = item.unit || "㎡";
  if (item.calc === "size") item.unit = item.unit || "㎡";
  if (item.calc === "labor") item.unit = item.unit || "人工";
  if (item.calc === "fixed") item.unit = item.unit || "式";
  if (item.calc === "other") item.unit = "";
}

function applyCalcFields(node, calc) {
  const show = {
    qty: ["qty", "area", "labor"].includes(calc),
    width: calc === "size",
    height: calc === "size",
    unitPrice: ["qty", "area", "size", "labor"].includes(calc),
    material: calc === "materialLabor",
    laborCost: calc === "materialLabor",
    amount: calc === "fixed" || calc === "other"
  };

  node.querySelector(".field-qty").classList.toggle("hidden", !show.qty);
  node.querySelector(".qty-label").textContent = calc === "area" ? "面積" : calc === "labor" ? "人工" : "数量";
  node.querySelector(".field-width").classList.toggle("hidden", !show.width);
  node.querySelector(".field-height").classList.toggle("hidden", !show.height);
  node.querySelector(".field-unitPrice").classList.toggle("hidden", !show.unitPrice);
  node.querySelector(".field-material").classList.toggle("hidden", !show.material);
  node.querySelector(".field-laborCost").classList.toggle("hidden", !show.laborCost);
  node.querySelector(".field-amount").classList.toggle("hidden", !show.amount);
}

function renderFavorites() {
  normalizeFavorites();
  favoritesList.innerHTML = "";
  if (FREE_VERSION) {
    favoritesList.innerHTML = `
      <div class="free-feature-card">
        <strong>よく使う項目保存は有料版の機能です</strong>
        <p>無料版では、書類作成画面の「よくある作業を1タップ追加」で操作感を確認できます。有料版では、自分の単価や明細を保存して何度でも呼び出せます。</p>
      </div>
    `;
    return;
  }
  const filter = state.settings.favoriteFilter || "all";
  const favorites = filter === "all" ? state.favorites : state.favorites.filter((item) => item.category === filter);

  if (!state.favorites.length) {
    favoritesList.innerHTML = '<p class="hint">まだ保存された項目はありません。書類作成で明細を作ってから保存できます。</p>';
    return;
  }

  if (!favorites.length) {
    favoritesList.innerHTML = '<p class="hint">このカテゴリには保存項目がありません。</p>';
    return;
  }

  favorites.forEach((favorite) => {
    const card = document.createElement("section");
    card.className = "favorite-card";
    card.innerHTML = `
      <div>
        <strong>${escapeHtml(favorite.name || "名称なし")}</strong>
        <p class="hint">${escapeHtml(favorite.category || "その他")} / ${escapeHtml(favorite.desc || "摘要なし")} / ${yen(calcItemAmount(favorite))}</p>
      </div>
      <div class="favorite-actions">
        <button type="button" class="ghost-button add-favorite">追加</button>
        <button type="button" class="ghost-button edit-favorite">編集</button>
        <button type="button" class="danger-button delete-favorite">削除</button>
      </div>
      ${editingFavoriteId === favorite.id ? favoriteEditFormHtml(favorite) : ""}
    `;
    card.querySelector(".add-favorite").addEventListener("click", () => {
      state.document.items.push({ ...favorite, id: crypto.randomUUID() });
      switchTab("document");
      update();
    });
    card.querySelector(".edit-favorite").addEventListener("click", () => {
      editingFavoriteId = editingFavoriteId === favorite.id ? null : favorite.id;
      renderFavorites();
    });
    card.querySelector(".delete-favorite").addEventListener("click", () => {
      if (!confirm("この保存項目を削除しますか？")) return;
      state.favorites = state.favorites.filter((item) => item.id !== favorite.id);
      update();
    });
    const editForm = card.querySelector(".favorite-edit-form");
    if (editForm) bindFavoriteEditForm(editForm, favorite);
    favoritesList.appendChild(card);
  });
}

function favoriteEditFormHtml(favorite) {
  return `
    <div class="favorite-edit-form">
      <div class="form-grid">
        <label>カテゴリ
          <select class="favorite-edit-category">
            ${["内装", "設備", "処分", "諸経費", "その他"].map((category) => `<option value="${category}" ${favorite.category === category ? "selected" : ""}>${category}</option>`).join("")}
          </select>
        </label>
        <label>名称
          <input class="favorite-edit-name" type="text" value="${escapeHtml(favorite.name || "")}">
        </label>
        <label class="wide">摘要
          <input class="favorite-edit-desc" type="text" value="${escapeHtml(favorite.desc || "")}">
        </label>
        <label>計算タイプ
          <select class="favorite-edit-calc">
            ${[
              ["qty", "数量 × 単価"],
              ["area", "㎡ × 単価"],
              ["size", "幅 × 高さ × 単価"],
              ["labor", "人工 × 単価"],
              ["materialLabor", "材料費 + 工賃"],
              ["fixed", "一式"],
              ["other", "その他"]
            ].map(([value, label]) => `<option value="${value}" ${favorite.calc === value ? "selected" : ""}>${label}</option>`).join("")}
          </select>
        </label>
        <label>数量/面積/人工
          <input class="favorite-edit-qty" type="number" step="0.01" value="${escapeHtml(favorite.qty || "")}">
        </label>
        <label>単位
          <input class="favorite-edit-unit" type="text" value="${escapeHtml(favorite.unit || "")}">
        </label>
        <label>単価
          <input class="favorite-edit-unit-price" type="number" step="1" value="${escapeHtml(favorite.unitPrice || "")}">
        </label>
        <label>金額
          <input class="favorite-edit-amount" type="number" step="1" value="${escapeHtml(favorite.amount || "")}">
        </label>
        <label class="wide">備考
          <input class="favorite-edit-note" type="text" value="${escapeHtml(favorite.note || "")}">
        </label>
      </div>
      <div class="favorite-actions">
        <button type="button" class="primary-button save-favorite-edit">保存</button>
        <button type="button" class="ghost-button cancel-favorite-edit">キャンセル</button>
      </div>
    </div>
  `;
}

function bindFavoriteEditForm(form, favorite) {
  form.querySelector(".save-favorite-edit").addEventListener("click", () => {
    favorite.category = form.querySelector(".favorite-edit-category").value;
    favorite.name = form.querySelector(".favorite-edit-name").value.trim();
    favorite.desc = form.querySelector(".favorite-edit-desc").value.trim();
    favorite.calc = form.querySelector(".favorite-edit-calc").value;
    favorite.qty = form.querySelector(".favorite-edit-qty").value;
    favorite.unit = form.querySelector(".favorite-edit-unit").value;
    favorite.unitPrice = form.querySelector(".favorite-edit-unit-price").value;
    favorite.amount = form.querySelector(".favorite-edit-amount").value;
    favorite.note = form.querySelector(".favorite-edit-note").value;
    adjustDefaultsForCalc(favorite);
    editingFavoriteId = null;
    update();
  });
  form.querySelector(".cancel-favorite-edit").addEventListener("click", () => {
    editingFavoriteId = null;
    renderFavorites();
  });
}

function renderHistory() {
  normalizeHistory();
  historyList.innerHTML = "";
  const records = filteredHistory();

  if (!state.history.length) {
    historyList.innerHTML = '<p class="hint">まだ保存された発行履歴はありません。書類作成画面の「履歴保存」から保存できます。</p>';
    return;
  }

  if (!records.length) {
    historyList.innerHTML = '<p class="hint">条件に合う発行履歴はありません。</p>';
    return;
  }

  records.forEach((record) => {
    const card = document.createElement("section");
    card.className = "history-card";
    card.innerHTML = `
      <div>
        <strong>${escapeHtml(record.customerName || "お客様名なし")}</strong>
        <dl>
          <dt>書類</dt><dd>${record.docType === "invoice" ? "請求書" : "見積書"}</dd>
          <dt>件名</dt><dd>${escapeHtml(record.projectName || "")}</dd>
          <dt>発行日</dt><dd>${escapeHtml(record.issueDate || "")}</dd>
          <dt>合計</dt><dd>${yen(record.total)}</dd>
        </dl>
      </div>
      <div class="favorite-actions">
        <button type="button" class="ghost-button load-history">再出力</button>
        <button type="button" class="danger-button delete-history">削除</button>
      </div>
    `;
    card.querySelector(".load-history").addEventListener("click", () => {
      loadHistoryRecord(record);
    });
    card.querySelector(".delete-history").addEventListener("click", () => {
      if (!confirm("この発行履歴を削除しますか？")) return;
      state.history = state.history.filter((item) => item.id !== record.id);
      update();
      showHistoryMessage("発行履歴を削除しました。");
    });
    historyList.appendChild(card);
  });
}

function filteredHistory() {
  const docType = document.querySelector("#historyDocFilter")?.value || "all";
  const from = document.querySelector("#historyDateFrom")?.value || "";
  const to = document.querySelector("#historyDateTo")?.value || "";
  const keyword = (document.querySelector("#historyKeyword")?.value || "").trim().toLowerCase();

  return state.history.filter((record) => {
    if (docType !== "all" && record.docType !== docType) return false;
    if (from && (record.issueDate || "") < from) return false;
    if (to && (record.issueDate || "") > to) return false;
    if (keyword) {
      const haystack = [record.customerName, record.projectName, record.documentNumber, record.siteAddress].join(" ").toLowerCase();
      if (!haystack.includes(keyword)) return false;
    }
    return true;
  });
}

function loadHistoryRecord(record) {
  state.document = {
    ...defaultDocument,
    docType: record.docType || "estimate",
    customerType: record.customerType || "person",
    customerName: record.customerName || "",
    customerPostalCode: record.customerPostalCode || "",
    customerSuffix: record.customerSuffix || "様",
    projectName: record.projectName || "",
    siteAddress: record.siteAddress || "",
    issueDate: record.issueDate || today,
    documentNumber: record.documentNumber || "",
    estimateDueDate: record.estimateDueDate || "",
    paymentDueDate: record.paymentDueDate || "",
    staffName: record.staffName || "",
    paymentTerms: record.paymentTerms || "",
    workPeriod: record.workPeriod || "",
    deliveryPlace: record.deliveryPlace || "",
    items: record.items.map((item) => ({ ...blankItem(), ...item, id: crypto.randomUUID(), amount: item.amount || item.amountCalculated || "" }))
  };
  normalizeDocumentCustomer();
  initFormValuesOnly();
  switchTab("document");
  update();
  openPreview();
}

function renderPreview() {
  const company = state.company;
  const doc = state.document;
  const total = totals();
  const title = doc.docType === "invoice" ? "請求書" : "見積書";
  const titleSpaced = doc.docType === "invoice" ? "請　求　書" : "見　積　書";
  const dueLabel = doc.docType === "invoice" ? "支払期限" : "見積有効期限";
  const dueDate = doc.docType === "invoice" ? doc.paymentDueDate : doc.estimateDueDate;
  const leadText = doc.docType === "invoice" ? "下記の通りご請求申し上げます。" : "下記の通りお見積り申し上げます。";
  const amountLabel = doc.docType === "invoice" ? "ご請求金額" : "お見積金額";
  const customerSuffix = doc.customerType === "company" ? "御中" : doc.customerSuffix || "様";
  const emptyRows = Math.max(0, 10 - doc.items.length);

  preview.innerHTML = `
    <div class="paper-title-bar">${titleSpaced}</div>

    <div class="paper-topline">
      <div class="customer-block">
        <div>〒${escapeHtml(doc.customerPostalCode || "")}</div>
        <div>${escapeHtml(doc.siteAddress || "")}</div>
        <h3 class="${doc.customerType === "company" ? "corporate-name" : ""}">
          ${escapeHtml(doc.customerName || "お客様名")} <span>${escapeHtml(customerSuffix)}</span>
        </h3>
        <p>${leadText}</p>
      </div>

      <div class="issuer-block">
        <div class="doc-meta-line"><span>発行日：</span><strong>${escapeHtml(doc.issueDate || "")}</strong></div>
        <div class="doc-meta-line"><span>${doc.docType === "invoice" ? "請求番号" : "見積番号"}：</span><strong>${escapeHtml(doc.documentNumber || "")}</strong></div>
        ${company.logo ? `<img class="paper-logo" src="${company.logo}" alt="会社ロゴ">` : ""}
        <h3>${escapeHtml(company.companyName || "会社名")}</h3>
        <div>〒${escapeHtml(company.postalCode || "")}</div>
        <div>${escapeHtml(company.companyAddress || "")}</div>
        <div>電話：${escapeHtml(company.phone || "")}</div>
        ${doc.showFax ? `<div>FAX：${escapeHtml(company.fax || "")}</div>` : ""}
        <div>E-mail：${escapeHtml(company.email || "")}</div>
        ${company.invoiceNumber ? `<div>${escapeHtml(company.invoiceNumber)}</div>` : ""}
        ${doc.staffName ? `<div>担当：${escapeHtml(doc.staffName)}</div>` : ""}
      </div>
    </div>

    <div class="amount-line">
      <span>${amountLabel}</span>
      <strong>￥ ${Number(total.total || 0).toLocaleString("ja-JP")}</strong>
    </div>

    <div class="preview-cards">
      ${doc.items.map((item, index) => `
        <section class="preview-card">
          <div class="preview-card-head">
            <span>${index + 1}. ${escapeHtml(item.name || "名称なし")}</span>
            <strong>${yen(calcItemAmount(item))}</strong>
          </div>
          <div class="preview-card-desc">${escapeHtml(item.desc || "")}</div>
          <div class="preview-card-meta">
            <span>数量：${escapeHtml(itemQuantityForPreview(item) || "-")}</span>
            <span>単位：${escapeHtml(itemUnitForPreview(item) || "-")}</span>
            <span>単価：${item.calc === "materialLabor" || item.calc === "fixed" || item.calc === "other" || !numberValue(item.unitPrice) ? "-" : yen(item.unitPrice)}</span>
          </div>
          ${item.note ? `<div class="preview-card-meta">備考：${escapeHtml(item.note)}</div>` : ""}
        </section>
      `).join("")}
    </div>

    <table class="paper-table">
      <thead>
        <tr>
          <th>名称 / 摘要</th>
          <th>数量</th>
          <th>単価</th>
          <th>金額</th>
        </tr>
      </thead>
      <tbody>
        ${doc.items.map((item) => `
          <tr>
            <td>
              <strong>${escapeHtml(item.name || "")}</strong>
              ${item.desc ? `<small>${escapeHtml(item.desc)}</small>` : ""}
              ${item.note ? `<small>備考：${escapeHtml(item.note)}</small>` : ""}
            </td>
            <td class="number">${escapeHtml(itemQuantityForPreview(item))} ${escapeHtml(itemUnitForPreview(item))}</td>
            <td class="number">${item.calc === "materialLabor" || item.calc === "fixed" || item.calc === "other" || !numberValue(item.unitPrice) ? "" : yen(item.unitPrice)}</td>
            <td class="number">${yen(calcItemAmount(item))}</td>
          </tr>
        `).join("")}
        ${Array.from({ length: emptyRows }).map(() => `
          <tr class="empty-row"><td></td><td></td><td></td><td></td></tr>
        `).join("")}
      </tbody>
    </table>

    <div class="paper-lower">
      <div class="terms-box">
        <div><strong>支払条件</strong><span>${escapeHtml(doc.paymentTerms || "")}</span></div>
        <div><strong>${dueLabel}</strong><span>${escapeHtml(dueDate || "")}</span></div>
        <div><strong>工期/納期</strong><span>${escapeHtml(doc.workPeriod || "")}</span></div>
        <div><strong>受渡場所</strong><span>${escapeHtml(doc.deliveryPlace || "")}</span></div>
      </div>

      <table class="summary-table">
        <tr><th>小計</th><td>￥</td><td>${Number(total.subtotal || 0).toLocaleString("ja-JP")}</td></tr>
        ${total.discount ? `<tr><th>値引き</th><td>￥</td><td>-${Number(total.discount || 0).toLocaleString("ja-JP")}</td></tr>` : ""}
        ${total.expense ? `<tr><th>諸経費</th><td>￥</td><td>${Number(total.expense || 0).toLocaleString("ja-JP")}</td></tr>` : ""}
        ${doc.showWelfare && total.welfare ? `<tr><th>法定福利費</th><td>￥</td><td>${Number(total.welfare || 0).toLocaleString("ja-JP")}</td></tr>` : ""}
        <tr><th>消費税</th><td>￥</td><td>${Number(total.tax || 0).toLocaleString("ja-JP")}</td></tr>
        <tr class="grand-total"><th>合計金額</th><td>￥</td><td>${Number(total.total || 0).toLocaleString("ja-JP")}</td></tr>
      </table>
    </div>

    <div class="paper-footer">
      ${doc.documentNote ? `<div class="paper-note"><strong>備考</strong>\n${escapeHtml(doc.documentNote)}</div>` : '<div class="paper-note"><strong>備考</strong></div>'}
      ${doc.showBank && company.bankInfo ? `<div class="bank-box"><strong>振込先</strong>\n${escapeHtml(company.bankInfo)}</div>` : ""}
    </div>
    ${doc.showSeal ? '<div class="seal-box">印</div>' : ""}
  `;

  document.querySelector("#fixedTotal").textContent = yen(total.total);
  const logo = document.querySelector("#logoPreview");
  logo.src = company.logo || "";
  logo.style.display = company.logo ? "block" : "none";
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function switchTab(tabId) {
  document.querySelectorAll(".tab-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.tab === tabId);
  });
  document.querySelectorAll(".tab-panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === tabId);
  });
}

function persistAndPreview() {
  saveAll();
  renderPreview();
}

function update() {
  saveAll();
  renderPresets();
  renderItems();
  renderFavorites();
  renderHistory();
  renderPreview();
}

function openPreview() {
  renderPreview();
  lastFocusedElement = document.activeElement;
  previewModal.classList.add("open");
  previewModal.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  closePreviewButton.focus();
}

function closePreview() {
  previewModal.classList.remove("open");
  previewModal.setAttribute("aria-hidden", "true");
  document.body.classList.remove("modal-open");
  if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
    lastFocusedElement.focus();
  }
}

document.querySelectorAll(".tab-button").forEach((button) => {
  button.addEventListener("click", () => switchTab(button.dataset.tab));
});

document.querySelector("#addItem").addEventListener("click", () => {
  state.document.items.push(blankItem());
  update();
});

document.querySelector("#saveCurrentItems").addEventListener("click", () => {
  if (FREE_VERSION) {
    showPaidFeatureMessage("よく使う項目の保存は有料版でのみご利用いただけます。");
    renderFavorites();
    return;
  }
  const usableItems = state.document.items.filter((item) => item.name || item.desc || calcItemAmount(item));
  const existing = new Set(state.favorites.map(itemSignature));
  const savedItems = usableItems
    .filter((item) => !existing.has(itemSignature(item)))
    .map((item) => ({ ...item, id: crypto.randomUUID() }));

  if (!savedItems.length) {
    showBackupMessage("すでに保存済みの明細です。");
  } else {
    state.favorites = [...savedItems, ...state.favorites].slice(0, 60);
    showBackupMessage(`${savedItems.length}件を保存しました。`);
  }
  update();
});

document.querySelector("#resetDocument").addEventListener("click", () => {
  if (!confirm("作成中の書類を新しくしますか？会社設定とよく使う項目は残ります。")) return;
  state.document = structuredClone(defaultDocument);
  state.document.issueDate = today;
  state.document.items = [blankItem()];
  initFormValuesOnly();
  update();
});

document.querySelector("#saveHistory").addEventListener("click", saveCurrentHistory);

document.querySelector("#scrollPreview").addEventListener("click", openPreview);

closePreviewButton.addEventListener("click", closePreview);

previewModal.addEventListener("click", (event) => {
  if (event.target === previewModal) closePreview();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && previewModal.classList.contains("open")) closePreview();
});

document.querySelector("#printButton").addEventListener("click", () => {
  renderPreview();
  window.print();
});

document.querySelector("#exportHistoryCsv").addEventListener("click", exportHistoryCsv);
document.querySelector("#exportDetailCsv").addEventListener("click", exportDetailCsv);
["#historyDocFilter", "#historyDateFrom", "#historyDateTo", "#historyKeyword"].forEach((selector) => {
  document.querySelector(selector).addEventListener("input", renderHistory);
  document.querySelector(selector).addEventListener("change", renderHistory);
});

function showBackupMessage(message) {
  const el = document.querySelector("#backupMessage");
  if (el) el.textContent = message;
}

function showHistoryMessage(message) {
  const el = document.querySelector("#historyMessage");
  if (el) el.textContent = message;
}

function saveCurrentHistory() {
  const total = totals();
  const doc = state.document;
  const record = {
    id: crypto.randomUUID(),
    savedAt: new Date().toISOString(),
    docType: doc.docType,
    documentNumber: doc.documentNumber,
    customerType: doc.customerType,
    customerName: doc.customerName,
    customerPostalCode: doc.customerPostalCode,
    customerSuffix: doc.customerType === "company" ? "御中" : doc.customerSuffix,
    projectName: doc.projectName,
    siteAddress: doc.siteAddress,
    issueDate: doc.issueDate,
    estimateDueDate: doc.estimateDueDate,
    paymentDueDate: doc.paymentDueDate,
    paymentTerms: doc.paymentTerms,
    workPeriod: doc.workPeriod,
    deliveryPlace: doc.deliveryPlace,
    staffName: doc.staffName,
    subtotal: total.subtotal,
    discount: total.discount,
    expense: total.expense,
    welfare: total.welfare,
    tax: total.tax,
    total: total.total,
    taxRate: state.settings.taxRate,
    items: doc.items.map((item) => ({ ...item, amountCalculated: calcItemAmount(item) }))
  };

  state.history = [record, ...state.history].slice(0, 300);
  saveAll();
  renderHistory();
  showHistoryMessage("発行履歴に保存しました。");
  switchTab("history");
}

function csvCell(value) {
  const text = String(value ?? "");
  return `"${text.replaceAll('"', '""')}"`;
}

function downloadCsv(filename, rows) {
  if (!rows.length) {
    showHistoryMessage("出力する履歴がありません。");
    return;
  }
  const csv = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    link.remove();
    URL.revokeObjectURL(url);
  }, 0);
  showHistoryMessage("CSVを出力しました。");
}

function exportHistoryCsv() {
  if (FREE_VERSION) {
    showPaidFeatureMessage("CSV出力は有料版でのみご利用いただけます。無料版では履歴一覧の確認までお試しできます。");
    return;
  }
  normalizeHistory();
  const records = filteredHistory();
  if (!records.length) {
    showHistoryMessage("出力する履歴がありません。");
    return;
  }
  const rows = [
    ["保存日時", "書類種別", "書類番号", "顧客名", "件名", "発行日", "小計", "値引き", "諸経費", "法定福利費", "消費税", "合計金額", "担当者"]
  ];

  records.forEach((record) => {
    rows.push([
      record.savedAt,
      record.docType === "invoice" ? "請求書" : "見積書",
      record.documentNumber,
      record.customerName,
      record.projectName,
      record.issueDate,
      record.subtotal,
      record.discount,
      record.expense,
      record.welfare,
      record.tax,
      record.total,
      record.staffName
    ]);
  });

  downloadCsv(`genba-mini-history-${today}.csv`, rows);
}

function exportDetailCsv() {
  if (FREE_VERSION) {
    showPaidFeatureMessage("明細付きCSV出力は有料版でのみご利用いただけます。");
    return;
  }
  normalizeHistory();
  const records = filteredHistory();
  if (!records.length) {
    showHistoryMessage("出力する履歴がありません。");
    return;
  }
  const rows = [
    ["保存日時", "書類種別", "書類番号", "顧客名", "件名", "発行日", "合計金額", "明細番号", "カテゴリ", "名称", "摘要", "計算タイプ", "数量", "単位", "単価", "金額", "備考"]
  ];

  records.forEach((record) => {
    if (!record.items.length) {
      rows.push([
        record.savedAt,
        record.docType === "invoice" ? "請求書" : "見積書",
        record.documentNumber,
        record.customerName,
        record.projectName,
        record.issueDate,
        record.total,
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        ""
      ]);
      return;
    }

    record.items.forEach((item, index) => {
      rows.push([
        record.savedAt,
        record.docType === "invoice" ? "請求書" : "見積書",
        record.documentNumber,
        record.customerName,
        record.projectName,
        record.issueDate,
        record.total,
        index + 1,
        item.category,
        item.name,
        item.desc,
        calcLabel(item.calc),
        itemQuantityForPreview(item),
        itemUnitForPreview(item),
        item.unitPrice,
        item.amountCalculated ?? calcItemAmount(item),
        item.note
      ]);
    });
  });

  downloadCsv(`genba-mini-history-details-${today}.csv`, rows);
}

function calcLabel(calc) {
  const labels = {
    qty: "数量 × 単価",
    area: "㎡ × 単価",
    size: "幅 × 高さ × 単価",
    labor: "人工 × 単価",
    materialLabor: "材料費 + 工賃",
    fixed: "一式",
    other: "その他"
  };
  return labels[calc] || calc || "";
}

function exportBackup() {
  if (FREE_VERSION) {
    showPaidFeatureMessage("会社情報やよく使う項目の控え保存は有料版でのみご利用いただけます。");
    return;
  }
  saveAll();
  const payload = {
    app: "現場見積ミニメーカー",
    version: 1,
    savedAt: new Date().toISOString(),
    company: state.company,
    favorites: state.favorites,
    history: state.history,
    document: state.document,
    settings: state.settings
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `genba-mini-backup-${today}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showBackupMessage("控えファイルを保存しました。");
}

function importBackup(event) {
  if (FREE_VERSION) {
    showPaidFeatureMessage("控えファイルの読み込みは有料版でのみご利用いただけます。");
    event.target.value = "";
    return;
  }
  const file = event.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!data || data.app !== "現場見積ミニメーカー") {
        throw new Error("invalid backup");
      }
      state.company = { ...defaultCompany, ...(data.company || {}) };
      state.document = { ...defaultDocument, ...(data.document || {}) };
      state.favorites = Array.isArray(data.favorites) ? data.favorites : [];
      state.history = Array.isArray(data.history) ? data.history : [];
      state.settings = { ...defaultSettings, ...(data.settings || {}) };
      ensureDocumentItems();
      normalizeFavorites();
      normalizeHistory();
      initFormValuesOnly();
      initCompanyValuesOnly();
      setValue("taxRate", state.settings.taxRate);
      setValue("rounding", state.settings.rounding);
      setValue("favoriteFilter", state.settings.favoriteFilter);
      update();
      showBackupMessage("控えファイルから戻しました。");
    } catch {
      showBackupMessage("このファイルは読み込めませんでした。");
    } finally {
      event.target.value = "";
    }
  };
  reader.readAsText(file);
}

function initFormValuesOnly() {
  Object.keys(defaultDocument).forEach((key) => setValue(key, state.document[key]));
  document.querySelectorAll("input[name='docType']").forEach((radio) => {
    radio.checked = radio.value === state.document.docType;
  });
}

function initCompanyValuesOnly() {
  Object.keys(defaultCompany).forEach((key) => {
    if (key !== "logo") setValue(key, state.company[key]);
  });
}

initForm();
update();
