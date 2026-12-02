if (typeof QRCode === "undefined") {
  const qrFallback = document.createElement("script");
  qrFallback.src = "https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js";
  document.head.appendChild(qrFallback);
}
document.addEventListener("DOMContentLoaded", () => {
  const STORAGE_KEY = "mealpass-cart-v2";
  const money = value => "₹" + Number(value || 0).toLocaleString("en-IN");

  function readCart() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; }
    catch (_) { return {}; }
  }
  function saveCart(cart) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
  }
  function getCatalogFromPage() {
    const catalog = {};
    document.querySelectorAll(".food-card[data-id]").forEach(card => {
      catalog[card.dataset.id] = {
        id: card.dataset.id,
        name: card.dataset.name,
        price: Number(card.dataset.price)
      };
    });
    return catalog;
  }
  function getCartSummary(cart, catalog) {
    const items = [];
    let total = 0;
    let count = 0;
    Object.entries(cart).forEach(([id, quantity]) => {
      const item = catalog[id];
      const qty = Math.max(0, Math.min(20, Number(quantity) || 0));
      if (item && qty > 0) {
        const lineTotal = qty * item.price;
        items.push({ ...item, quantity: qty, lineTotal });
        total += lineTotal;
        count += qty;
      }
    });
    return { items, total, count };
  }

  const pageCatalog = getCatalogFromPage();
  const cart = readCart();
  document.querySelectorAll(".food-card[data-id]").forEach(card => {
    const id = card.dataset.id;
    const input = card.querySelector(".quantity");
    if (!input) return;
    input.value = Math.max(0, Math.min(20, Number(cart[id]) || 0));
    if (!input.parentElement.classList.contains("quantity-stepper")) {
      const stepper = document.createElement("div");
      stepper.className = "quantity-stepper";
      input.parentNode.insertBefore(stepper, input);
      stepper.appendChild(input);
      const minus = document.createElement("button");
      minus.type = "button"; minus.className = "qty-step"; minus.textContent = "−";
      const plus = document.createElement("button");
      plus.type = "button"; plus.className = "qty-step"; plus.textContent = "+";
      stepper.insertBefore(minus, input); stepper.appendChild(plus);
      const changeQty = delta => {
        input.value = Math.max(0, Math.min(10, Number(input.value || 0) + delta));
        input.dispatchEvent(new Event("input", { bubbles: true }));
      };
      minus.addEventListener("click", () => changeQty(-1));
      plus.addEventListener("click", () => changeQty(1));
    }
    input.addEventListener("input", () => {
      const qty = Math.max(0, Math.min(20, Number(input.value) || 0));
      input.value = qty;
      const updated = readCart();
      if (qty > 0) updated[id] = qty;
      else delete updated[id];
      saveCart(updated);
      updateSummary();
      hideCheckoutPanels();
    });
  });

  function hideCheckoutPanels() {
    document.getElementById("paymentPanel")?.classList.add("hidden");
    document.getElementById("tokenPanel")?.classList.add("hidden");
    const payButton = document.getElementById("payNowBtn");
    if (payButton) {
      payButton.disabled = false;
      payButton.textContent = "Confirm Order ✓";
    }
    const message = document.getElementById("paymentMessage");
    if (message) message.textContent = "";
  }

  function updateSummary() {
    const allCart = readCart();
    const catalog = { ...pageCatalog };
    // Add the shared catalogue so summary works when items were selected on other pages.
    Object.assign(catalog, {
      meals:{name:"South Indian Meals",price:50}, lemon:{name:"Lemon Rice",price:35}, curd:{name:"Curd Rice",price:25},
      biryani:{name:"Veg Biryani",price:60}, tomato:{name:"Tomato Rice",price:35},
      dosa:{name:"Plain Dosa",price:30}, idli:{name:"Idli (2 pieces)",price:20}, samosa:{name:"Samosa",price:15},
      sandwich:{name:"Veg Sandwich",price:40}, puffs:{name:"Veg Puffs",price:20}, noodles:{name:"Veg Noodles",price:50},
      lime:{name:"Fresh Lime Juice",price:20}, tea:{name:"Tea",price:12}, coffee:{name:"Coffee",price:18},
      buttermilk:{name:"Buttermilk",price:15}, water:{name:"Water Bottle",price:10},
      "south-meals":{name:"South Indian Meals",price:50}, "lemon-rice":{name:"Lemon Rice",price:35},
      "curd-rice":{name:"Curd Rice",price:25}, "veg-biryani":{name:"Veg Biryani",price:60},
      "tomato-rice":{name:"Tomato Rice",price:35}, "veg-roll":{name:"Veg Roll",price:25},
      "egg-puffs":{name:"Egg Puffs",price:20}, "veg-sandwich":{name:"Veg Sandwich",price:40},
      "veg-puffs":{name:"Veg Puffs",price:20}, "veg-noodles":{name:"Veg Noodles",price:50},
      "lime-juice":{name:"Fresh Lime Juice",price:20}, tilo:{name:"Tilo",price:15},
      "water-bottle":{name:"Water Bottle",price:10}
    });
    const summary = getCartSummary(allCart, catalog);
    const countText = summary.count ? `${summary.count} item(s) selected across your menu.` : "No items selected yet.";
    ["cartCount","homeCartCount"].forEach(id => { const el=document.getElementById(id); if(el) el.textContent=countText; });
    ["cartTotal","homeCartTotal"].forEach(id => { const el=document.getElementById(id); if(el) el.textContent=money(summary.total); });
    return summary;
  }

  updateSummary();

  const checkoutBtn = document.getElementById("checkoutBtn");
  const paymentPanel = document.getElementById("paymentPanel");
  const paymentTotal = document.getElementById("paymentTotal");
  const paymentMessage = document.getElementById("paymentMessage");
  const tokenPanel = document.getElementById("tokenPanel");

  checkoutBtn?.addEventListener("click", () => {
    const summary = updateSummary();
    if (!summary.items.length || summary.total <= 0) {
      alert("Please select at least one food item from any menu page.");
      return;
    }
    if (paymentTotal) paymentTotal.textContent = money(summary.total);
    tokenPanel?.classList.add("hidden");
    paymentPanel?.classList.remove("hidden");
    paymentPanel?.scrollIntoView({ behavior:"smooth", block:"start" });
  });

  document.getElementById("cancelPaymentBtn")?.addEventListener("click", () => {
    paymentPanel?.classList.add("hidden");
    if (paymentMessage) paymentMessage.textContent = "";
  });

  function loadQrLibrary() {
    return new Promise((resolve, reject) => {
      if (window.QRCode) return resolve(window.QRCode);
      const urls = [
        "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js",
        "https://cdn.jsdelivr.net/npm/qrcodejs@1.0.0/qrcode.min.js"
      ];
      let index = 0;
      const tryNext = () => {
        if (window.QRCode) return resolve(window.QRCode);
        if (index >= urls.length) return reject(new Error("QR library could not load. Check your internet connection."));
        const script = document.createElement("script");
        script.src = urls[index++];
        script.onload = () => window.QRCode ? resolve(window.QRCode) : tryNext();
        script.onerror = tryNext;
        document.head.appendChild(script);
      };
      tryNext();
    });
  }

  document.getElementById("payNowBtn")?.addEventListener("click", async () => {
    const summary = updateSummary();
    if (!summary.items.length || summary.total <= 0) {
      alert("Please select food items first.");
      return;
    }

    const payButton = document.getElementById("payNowBtn");
    const paymentMessage = document.getElementById("paymentMessage");
    const qrBox = document.getElementById("qrCode");
    const tokenPanel = document.getElementById("tokenPanel");
    if (payButton.disabled) return;

    payButton.disabled = true;
    payButton.textContent = "Generating QR…";
    if (paymentMessage) paymentMessage.textContent = "Creating your QR token. Please wait…";

    const tokenNo = "MP" + Math.floor(100000 + Math.random() * 900000);
    const lines = summary.items.map(item =>
      `${item.name} | Qty: ${item.quantity} | Unit: ₹${item.price} | Line total: ₹${item.lineTotal}`
    );
    const detailText = [
      "MEALPASS ORDER TOKEN",
      `Token: ${tokenNo}`,
      "Payment: ONLINE PAYMENT NOT PROCESSED",
      "",
      "ORDER ITEMS:",
      ...lines,
      "",
      `TOTAL ITEMS: ${summary.count}`,
      `GRAND TOTAL: ₹${summary.total}`,
      "Thank you for using MealPass!"
    ].join("\n");

    try {
      const QR = await loadQrLibrary();
      qrBox.innerHTML = "";
      // Keep QR payload compact so it fits even when many items are selected.
      const qrText = [
        "MEALPASS",
        "Token:" + tokenNo,
        ...summary.items.map(item => `${item.name} x${item.quantity} @${item.price}=${item.lineTotal}`),
        "Total:" + summary.total,
        "ONLINE PAYMENT NOT PROCESSED"
      ].join("\\n");
      new QR(qrBox, {
        text: qrText,
        width: 220,
        height: 220,
        correctLevel: QR.CorrectLevel.L
      });
      const tokenNumber = document.getElementById("tokenNumber");
      if (tokenNumber) tokenNumber.textContent = tokenNo;
      const tokenDetails = document.getElementById("tokenDetails");
      if (tokenDetails) tokenDetails.textContent = detailText;

      tokenPanel?.classList.remove("hidden");
      if (paymentMessage) paymentMessage.textContent = "Order confirmed. Online payment is not processed on this website.";
      payButton.textContent = "Order Confirmed ✓";
      tokenPanel?.scrollIntoView({ behavior: "smooth", block: "start" });
      try { if (navigator.vibrate) navigator.vibrate([180, 90, 180]); } catch (_) {}
    } catch (error) {
      if (paymentMessage) paymentMessage.textContent = "QR could not load because the QR library needs internet. Connect to the internet, refresh the page, and try again.";
      payButton.disabled = false;
      payButton.textContent = "Retry QR Generation";
    }
  });

  document.getElementById("newOrderBtn")?.addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);
    document.querySelectorAll(".quantity").forEach(input => input.value = 0);
    hideCheckoutPanels();
    updateSummary();
    window.scrollTo({ top:0, behavior:"smooth" });
  });
});
