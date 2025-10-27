/* ============= CONFIG ============= */

// Use your Paystack public key (test or live). Currently set to the test key you supplied earlier.
const PAYSTACK_PUBLIC_KEY = "pk_live_c61d69f1950337bd79d1b181835c4bf3a4b747cd";

// If you want to save orders to Firebase Firestore, set SAVE_ORDERS = true and fill FIREBASE_CONFIG.
// By default this is disabled.
const SAVE_ORDERS = false;
const FIREBASE_CONFIG = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};

/* ============= GLOBAL STATE ============= */
document.getElementById("year").innerText = new Date().getFullYear();
let cart = [];
let total = 0;
let galleryPositions = {}; // track current slide per product index

/* ============= PRODUCTS (edit images / prices / descriptions) ============= */
/* Each product must use `images: [ ... ]` (array of URLs). Make sure ids are unique. */
const PRODUCTS = [
  {
    id: "asap-tanktop-1",
    name: "ASAP Tanktop -- Green, Black, White, Skyblue",
    price: 29900,
    images: ["https://i.imgur.com/yTzTjrS.jpeg"],
    desc: "Even during the summer, you gotta pray."
  },
  {
    id: "asap-girls-tanktop",
    name: "ASAP Girls Tanktop -- Black, White",
    price: 20000,
    images: ["https://i.imgur.com/sSJneRL.jpeg"],
    desc: "Your body is the temple of God."
  },
  {
    id: "asap-armless",
    name: "ASAP Washout Armless -- Brown, Ash, Navy Blue, Black",
    price: 49900,
    images: [
      "https://i.imgur.com/CNBViwN.jpeg",
      "https://i.imgur.com/CoOcbsP.jpeg",
      "https://i.imgur.com/lXXO52h.jpeg",
      "https://i.imgur.com/a7nodCj.jpeg",
      "https://i.imgur.com/Y655oAi.jpeg",
      "https://i.imgur.com/nrbRlvT.jpeg"
    ],
    desc: "Something special."
  },
  {
    id: "asap-washout-tess",
    name: "ASAP Washout Tess -- Black, Milk, Ash, Pink & Purple",
    price: 70000,
    images: [
      "https://i.imgur.com/f4bhi2d.jpeg",
      "https://i.imgur.com/0bUZKtA.jpeg",
      "https://i.imgur.com/Lzm0cXw.jpeg",
      "https://i.imgur.com/gzlO4ia.jpeg",
      "https://i.imgur.com/xcY0QlX.jpeg"
    ],
    desc: "Let your dress speak for itself."
  },
  {
    id: "asap-totebag",
    name: "ASAP Unisex Vintage Shoulder Tote Bag - Off white and black",
    price: 25000,
    images: [
      "https://i.imgur.com/q2kdeZa.jpeg",
      "https://i.imgur.com/l45jhl3.jpeg"
    ],
    desc: "Carry a prayer in your hands."
  }
];

/* ============= RENDER PRODUCTS ============= */
function renderProducts() {
  const container = document.getElementById("products");
  container.innerHTML = "";

  PRODUCTS.forEach((p, pIndex) => {
    const card = document.createElement("div");
    card.className = "product";

    const imgs = Array.isArray(p.images) ? p.images : (p.image ? [p.image] : []);
    if (!imgs.length) imgs.push("https://via.placeholder.com/600x400?text=No+image");

    // ensure gallery position default
    if (galleryPositions[pIndex] == null) galleryPositions[pIndex] = 0;

    // build gallery HTML
    const galleryHTML = `
      <div class="product-gallery" data-index="${pIndex}">
        <div class="track">
          ${imgs.map(src => `<img src="${src}" alt="${escapeHtml(p.name)}" loading="lazy">`).join("")}
        </div>
        ${imgs.length > 1 ? `
          <button class="gallery-btn left" aria-label="Previous image" onclick="slideImage(${pIndex}, -1)">‹</button>
          <button class="gallery-btn right" aria-label="Next image" onclick="slideImage(${pIndex}, 1)">›</button>
          <div class="dots">
            ${imgs.map((_, i) => `<span data-dot="${i}" class="${i===0 ? 'active' : ''}" onclick="goToImage(${pIndex}, ${i})"></span>`).join("")}
          </div>
        ` : ''}
      </div>
    `;

    card.innerHTML = `
      ${galleryHTML}
      <div class="info">
        <h3>${escapeHtml(p.name)}</h3>
        <p>₦${formatNumber(p.price)}</p>
      </div>
      <div class="add">
        <small style="color:#777">${escapeHtml(p.desc)}</small>
        <button class="btn primary" onclick="addToCart('${p.id}')">Add</button>
      </div>
    `;

    container.appendChild(card);
  });

  // attach touch listeners for swipe
  attachGalleryTouchHandlers();
}

/* ============= CART LOGIC ============= */
function addToCart(productId) {
  const product = PRODUCTS.find(p => p.id === productId);
  if (!product) return alert("Product not found.");
  // add shallow copy (so future qty support is possible)
  cart.push({ id: product.id, name: product.name, price: product.price });
  total += product.price;
  updateCartUI();
}

function updateCartUI() {
  document.getElementById("cart-count").innerText = cart.length;
  const list = document.getElementById("cart-items");
  list.innerHTML = "";
  cart.forEach((item, idx) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <span>${escapeHtml(item.name)}</span>
      <span>₦${formatNumber(item.price)} <button onclick="removeFromCart(${idx})" style="margin-left:8px" class="btn ghost">x</button></span>
    `;
    list.appendChild(li);
  });
  document.getElementById("cart-total").innerText = `Total: ₦${formatNumber(total)}`;
}

function removeFromCart(index) {
  if (index < 0 || index >= cart.length) return;
  total -= cart[index].price;
  cart.splice(index, 1);
  updateCartUI();
}

function clearCart() {
  if (!confirm("Clear cart?")) return;
  cart = [];
  total = 0;
  updateCartUI();
}

/* ============= CHECKOUT (Paystack) ============= */
function startCheckout(e) {
  e.preventDefault();
  if (cart.length === 0) return alert("Cart is empty.");

  const name = document.getElementById("name").value.trim();
  const email = document.getElementById("email").value.trim();
  const phone = document.getElementById("phone").value.trim();
  const address = document.getElementById("address").value.trim();

  if (!name || !email || !phone || !address) return alert("Please fill customer details.");

  const reference = "ASAP-" + Date.now();
  const amountKobo = Math.round(total * 100); // convert Naira to kobo

  const provisionalOrder = {
    reference,
    name, email, phone, address,
    items: cart,
    total,
    currency: "NGN",
    status: "pending",
    createdAt: new Date().toISOString()
  };

  // Optionally save provisional order if Firestore configured
  if (SAVE_ORDERS && window.db) {
    db.collection("orders").doc(reference).set(provisionalOrder)
      .then(() => console.log("Provisional order saved."))
      .catch(err => console.warn("Order save failed:", err));
  }

  let handler = PaystackPop.setup({
    key: PAYSTACK_PUBLIC_KEY,
    email: email,
    amount: amountKobo,
    currency: "NGN",
    ref: reference,
    metadata: {
      custom_fields: [
        { display_name: "Full Name", variable_name: "name", value: name },
        { display_name: "Phone", variable_name: "phone", value: phone }
      ]
    },
    callback: function (response) {
      alert("Payment successful. Reference: " + response.reference);

      if (SAVE_ORDERS && window.db) {
        db.collection("orders").doc(reference).update({
          status: "paid",
          paidAt: new Date().toISOString(),
          paystackRef: response.reference
        }).catch(err => console.warn("Could not update paid status:", err));
      }

      cart = [];
      total = 0;
      updateCartUI();
      document.getElementById("checkout-form").reset();
    },
    onClose: function () {
      alert("Transaction closed.");
    }
  });

  handler.openIframe();
}

/* ============= GALLERY: sliding & swipe ============= */

function slideImage(productIndex, direction) {
  const gallery = document.querySelector(`.product-gallery[data-index="${productIndex}"]`);
  if (!gallery) return;
  const track = gallery.querySelector(".track");
  const imgs = track.children;
  const total = imgs.length;

  if (galleryPositions[productIndex] == null) galleryPositions[productIndex] = 0;
  galleryPositions[productIndex] = (galleryPositions[productIndex] + direction + total) % total;
  updateGalleryPosition(gallery, productIndex);
}

function goToImage(productIndex, idx) {
  const gallery = document.querySelector(`.product-gallery[data-index="${productIndex}"]`);
  if (!gallery) return;
  galleryPositions[productIndex] = idx;
  updateGalleryPosition(gallery, productIndex);
}

function updateGalleryPosition(gallery, productIndex) {
  const track = gallery.querySelector(".track");
  const imgs = track.children;
  const pos = galleryPositions[productIndex] || 0;
  track.style.transform = `translateX(-${pos * 100}%)`;

  const dots = gallery.querySelectorAll(".dots span");
  dots.forEach((d, i) => d.classList.toggle("active", i === pos));
}

/* Touch / swipe handlers */
function attachGalleryTouchHandlers() {
  const galleries = document.querySelectorAll(".product-gallery");
  galleries.forEach(gallery => {
    const track = gallery.querySelector(".track");
    if (!track) return;

    let startX = 0;
    let currentX = 0;
    let touching = false;
    let productIndex = Number(gallery.dataset.index);
    let width = gallery.clientWidth;

    function onStart(e) {
      touching = true;
      startX = e.touches ? e.touches[0].clientX : e.clientX;
      currentX = startX;
      width = gallery.clientWidth;
      track.style.transition = 'none';
    }
    function onMove(e) {
      if (!touching) return;
      currentX = e.touches ? e.touches[0].clientX : e.clientX;
      const dx = currentX - startX;
      const pos = (galleryPositions[productIndex] || 0);
      // compute translate in px
      const translate = -pos * width + dx;
      track.style.transform = `translateX(${translate}px)`;
    }
    function onEnd(e) {
      if (!touching) return;
      touching = false;
      const dx = currentX - startX;
      track.style.transition = '';
      const threshold = Math.max(20, width * 0.15); // require 15% swipe or 20px
      if (dx > threshold) {
        slideImage(productIndex, -1);
      } else if (dx < -threshold) {
        slideImage(productIndex, 1);
      } else {
        // snap back
        updateGalleryPosition(gallery, productIndex);
      }
    }

    // pointer / mouse support
    gallery.addEventListener('touchstart', onStart, {passive:true});
    gallery.addEventListener('touchmove', onMove, {passive:true});
    gallery.addEventListener('touchend', onEnd);

    gallery.addEventListener('mousedown', function (e) {
      // allow mouse drag on desktop
      onStart(e);
      const mouseMove = (ev) => onMove(ev);
      const mouseUp = (ev) => {
        onEnd(ev);
        window.removeEventListener('mousemove', mouseMove);
        window.removeEventListener('mouseup', mouseUp);
      };
      window.addEventListener('mousemove', mouseMove);
      window.addEventListener('mouseup', mouseUp);
    });
  });
}

/* ============= HELPERS ============= */
function scrollToShop() { document.getElementById("shop").scrollIntoView({ behavior: "smooth" }); }
function formatNumber(n) { return Number(n).toLocaleString(); }
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, function (m) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]; }); }

/* ============= INIT ============= */
// Optionally initialize Firebase if configured
if (SAVE_ORDERS) {
  if (!FIREBASE_CONFIG.apiKey) {
    console.warn("Firebase config missing. Set FIREBASE_CONFIG and enable SAVE_ORDERS if you want to save orders.");
  } else {
    // eslint-disable-next-line no-undef
    firebase.initializeApp(FIREBASE_CONFIG);
    window.db = firebase.firestore();
  }
}

renderProducts();
updateCartUI();