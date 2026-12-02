
const itemsContainer = document.getElementById("itemsContainer");
const addItemBtn = document.getElementById("addItemBtn");
const grandTotal = document.getElementById("grandTotal");
const approveBtn = document.getElementById("approveBtn");
const receiptSection = document.getElementById("receiptSection");
const receiptContent = document.getElementById("receiptContent");
const sendSmsBtn = document.getElementById("sendSmsBtn");
const orderHistory = document.getElementById("orderHistory");

let orderItems = [];
let smsMessage = "";
let orderApproved = false;
let approvedOrder = null;

function money(amount) {
  return Number(amount).toLocaleString("en-US") + " RWF";
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function addItem() {
  orderItems.push({
    id: Date.now() + Math.random(),
    name: "",
    unit: "Piece",
    quantity: 1,
    price: 0
  });

  displayItems();
  calculateTotal();
}

function displayItems() {
  itemsContainer.innerHTML = "";

  orderItems.forEach((item, index) => {
    const card = document.createElement("div");
    card.className = "item-card";

    card.innerHTML = `
      <h4>Product ${index + 1}</h4>

      <label>Product Name</label>
      <input class="product-name" placeholder="e.g. Rice">

      <label>Selling Unit</label>
      <select class="product-unit">
        ${["Sack", "Bag", "Carton", "Box", "Bottle",
        "Piece", "Packet", "Container", "Other"]
        .map(unit => `
          <option value="${unit}" ${item.unit === unit ? "selected" : ""}>
            ${unit}
          </option>
        `).join("")}
      </select>

      <label>Quantity</label>
      <input type="number" class="product-quantity"
        min="1" step="1" value="1">

      <label>Price per unit (RWF)</label>
      <input type="number" class="product-price"
        min="0" step="1" value="0">

      <p class="item-subtotal">Subtotal: 0 RWF</p>

      <button type="button" class="remove-btn">
        Remove Product
      </button>
    `;

    const name = card.querySelector(".product-name");
    const unit = card.querySelector(".product-unit");
    const quantity = card.querySelector(".product-quantity");
    const price = card.querySelector(".product-price");
    const subtotal = card.querySelector(".item-subtotal");

    name.value = item.name;

    name.addEventListener("input", () => {
      item.name = name.value;
    });

    unit.addEventListener("change", () => {
      item.unit = unit.value;
    });

    function update() {
      item.quantity = Math.max(
        1,
        Math.floor(Number(quantity.value) || 1)
      );

      item.price = Math.max(0, Number(price.value) || 0);

      subtotal.textContent =
        "Subtotal: " + money(item.quantity * item.price);

      calculateTotal();
    }

    quantity.addEventListener("input", update);
    price.addEventListener("input", update);

    card.querySelector(".remove-btn").addEventListener("click", () => {
      orderItems = orderItems.filter(p => p.id !== item.id);
      displayItems();
      calculateTotal();
    });

    itemsContainer.appendChild(card);
    update();
  });
}

function calculateTotal() {
  const total = orderItems.reduce(
    (sum, item) => sum + item.quantity * item.price, 0
  );

  grandTotal.textContent = money(total);
  return total;
}

function getSavedOrders() {
  try {
    return JSON.parse(localStorage.getItem("boscoOrderHistory")) || [];
  } catch {
    return [];
  }
}

function saveOrder(order) {
  const orders = getSavedOrders();
  orders.unshift(order);
  localStorage.setItem("boscoOrderHistory", JSON.stringify(orders));
}

function displayHistory() {
  const orders = getSavedOrders();

  if (orders.length === 0) {
    orderHistory.innerHTML = "<p>No orders saved yet.</p>";
    return;
  }

  orderHistory.innerHTML = orders.map(order => `
    <div class="history-order">
      <h4>${escapeHTML(order.reference)}</h4>
      <p><strong>Customer:</strong> ${escapeHTML(order.customer)}</p>
      <p><strong>Phone:</strong> ${escapeHTML(order.phone)}</p>
      <p><strong>Date:</strong> ${escapeHTML(order.date)}</p>

      ${order.items.map(item => `
        <p>
          ${escapeHTML(item.name)}:
          ${item.quantity} ${escapeHTML(item.unit)}
          × ${money(item.price)}
          = ${money(item.quantity * item.price)}
        </p>
      `).join("")}

      <p class="history-total">
        Total: ${money(order.total)}
      </p>
    </div>
  `).join("");
}

approveBtn.addEventListener("click", () => {
  const customer = document.getElementById("customerName").value.trim();
  const phone = document.getElementById("customerPhone").value.trim();

  if (!customer || !phone) {
    alert("Enter the customer's name and phone number.");
    return;
  }

  if (orderItems.length === 0) {
    alert("Add at least one product.");
    return;
  }

  const invalid = orderItems.some(item =>
    !item.name.trim() ||
    item.quantity < 1 ||
    item.price <= 0
  );

  if (invalid) {
    alert("Complete all product names, quantities and prices.");
    return;
  }

  const total = calculateTotal();

  const order = {
    reference: "BS-" + Date.now(),
    customer: customer,
    phone: phone,
    date: new Date().toLocaleString(),
    items: orderItems.map(item => ({ ...item })),
    total: total
  };

  let lines = [
    "Dear " + customer + ",",
    "Your Bosco Store order is confirmed:",
    ""
  ];

  order.items.forEach(item => {
    lines.push(
      item.name + ": " +
      item.quantity + " " + item.unit +
      " x " + money(item.price) +
      " = " + money(item.quantity * item.price)
    );
  });

  lines.push("");
  lines.push("TOTAL: " + money(total));
  lines.push("Thank you for shopping with Bosco Store.");

  smsMessage = lines.join("\n");
  approvedOrder = order;
  orderApproved = true;

  receiptContent.innerHTML = `
    <p><strong>Reference:</strong> ${escapeHTML(order.reference)}</p>
    <p><strong>Customer:</strong> ${escapeHTML(customer)}</p>
    <p><strong>Phone:</strong> ${escapeHTML(phone)}</p>
    <hr>
    ${order.items.map(item => `
      <p>
        ${escapeHTML(item.name)} —
        ${item.quantity} ${escapeHTML(item.unit)}
        × ${money(item.price)}
        = <strong>${money(item.quantity * item.price)}</strong>
      </p>
    `).join("")}
    <hr>
    <h2>${money(total)}</h2>
  `;

  receiptSection.classList.remove("hidden");

  saveOrder(order);
  displayHistory();

  alert("Order approved and saved successfully!");
});

sendSmsBtn.addEventListener("click", () => {
  if (!orderApproved || !approvedOrder) {
    alert("Approve the order first.");
    return;
  }

  const phone = approvedOrder.phone;

  const url =
    "sms:" + encodeURIComponent(phone) +
    "?body=" + encodeURIComponent(smsMessage);

  window.location.href = url;
});

addItemBtn.addEventListener("click", addItem);

addItem();
displayHistory();
