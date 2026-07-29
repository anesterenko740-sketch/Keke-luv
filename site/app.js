/* Интерактив сайта. Без зависимостей и сборки: файл кладётся в HTML как есть. */
(function () {
  "use strict";

  var DATA = window.__KUKIS__ || {};
  var PRICES = DATA.prices || {};
  var NAMES = DATA.names || {};
  var FREE_FROM = DATA.freeFrom || 2500;
  var DELIVERY = DATA.deliveryPrice || 390;
  var TELEGRAM = DATA.telegram || "";
  var PHONE = DATA.phone || "";
  var STORE = "kukis.cart.v2";

  var $ = function (sel, root) {
    return (root || document).querySelector(sel);
  };
  var $$ = function (sel, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(sel));
  };

  var money = function (value) {
    return new Intl.NumberFormat("ru-RU", {
      style: "currency",
      currency: "RUB",
      maximumFractionDigits: 0,
    })
      .format(value)
      .replace(/ /g, " ");
  };

  var plural = function (n, forms) {
    var m10 = n % 10;
    var m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return forms[0];
    if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return forms[1];
    return forms[2];
  };

  /* ------------------------------------------------------------- шапка -- */

  var head = $(".head");
  if (head) {
    var onScroll = function () {
      head.classList.toggle("is-stuck", window.scrollY > 12);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  /* --------------------------------------------------- мобильное меню -- */

  var sheet = $("#sheet");
  var openSheet = function (on) {
    if (!sheet) return;
    sheet.classList.toggle("is-open", on);
    sheet.setAttribute("aria-hidden", on ? "false" : "true");
    document.body.style.overflow = on ? "hidden" : "";
    if (on) {
      var close = $("#sheet-close");
      if (close) close.focus();
    }
  };
  var burger = $("#burger");
  if (burger) burger.addEventListener("click", function () { openSheet(true); });
  var sheetClose = $("#sheet-close");
  if (sheetClose) sheetClose.addEventListener("click", function () { openSheet(false); });
  if (sheet) {
    $$("a", sheet).forEach(function (a) {
      a.addEventListener("click", function () { openSheet(false); });
    });
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") openSheet(false);
  });

  /* ---------------------------------------------------- появление блоков */

  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.05 },
    );
    $$(".reveal").forEach(function (node) { io.observe(node); });
    // Страховка: если наблюдатель почему-то не сработал, через две с
    // половиной секунды показываем всё — пустых экранов быть не должно.
    window.setTimeout(function () {
      $$(".reveal").forEach(function (node) { node.classList.add("is-in"); });
    }, 2500);
  } else {
    $$(".reveal").forEach(function (node) { node.classList.add("is-in"); });
  }

  /* -------------------------------------------------------------- меню -- */

  var chips = $$(".chip");
  var items = $$(".item");

  chips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      var tag = chip.dataset.tag;
      chips.forEach(function (c) {
        c.setAttribute("aria-pressed", String(c === chip));
      });
      var shown = 0;
      items.forEach(function (item) {
        var tags = (item.dataset.tags || "").split(",");
        var on = tag === "all" || tags.indexOf(tag) !== -1;
        item.hidden = !on;
        if (on) shown += 1;
      });
      var live = $("#menu-live");
      if (live) {
        live.textContent =
          "Показано " + shown + " " + plural(shown, ["позиция", "позиции", "позиций"]);
      }
    });
  });

  $$(".item__row").forEach(function (row) {
    row.addEventListener("click", function (e) {
      if (e.target.closest(".item__add")) return;
      var panel = row.parentElement.querySelector(".item__panel");
      var open = row.getAttribute("aria-expanded") === "true";
      row.setAttribute("aria-expanded", String(!open));
      if (panel) panel.dataset.open = String(!open);
    });
  });

  /* ------------------------------------------------------------ корзина - */

  var cart = {};
  try {
    var saved = JSON.parse(localStorage.getItem(STORE) || "{}");
    Object.keys(saved).forEach(function (slug) {
      var qty = parseInt(saved[slug], 10);
      if (PRICES[slug] && qty > 0) cart[slug] = Math.min(qty, 99);
    });
  } catch (err) {
    cart = {};
  }

  var cartEl = $("#cart");
  var cartItems = $("#cart-items");
  var cartSum = $("#cart-sum");
  var cartCount = $("#cart-count");
  var badge = $("#badge");

  var total = function () {
    return Object.keys(cart).reduce(function (sum, slug) {
      return sum + (PRICES[slug] || 0) * cart[slug];
    }, 0);
  };
  var count = function () {
    return Object.keys(cart).reduce(function (sum, slug) {
      return sum + cart[slug];
    }, 0);
  };

  var save = function () {
    try {
      localStorage.setItem(STORE, JSON.stringify(cart));
    } catch (err) {
      /* приватный режим — просто не сохраняем */
    }
  };

  var renderCart = function () {
    var n = count();
    var sum = total();

    if (badge) {
      badge.textContent = n > 0 ? String(n) : "";
      badge.hidden = n === 0;
    }
    var bagBtn = $("#bag");
    if (bagBtn) {
      bagBtn.setAttribute(
        "aria-label",
        n > 0 ? "Корзина, товаров: " + n : "Корзина, пусто",
      );
    }

    if (cartEl) cartEl.classList.toggle("is-on", n > 0);
    if (n === 0) cartEl && cartEl.classList.remove("is-open");

    if (cartSum) cartSum.textContent = money(sum);
    if (cartCount) {
      var left = FREE_FROM - sum;
      cartCount.textContent =
        n +
        " " +
        plural(n, ["печенье", "печенья", "печений"]) +
        (left > 0 ? " · до бесплатной доставки " + money(left) : " · доставка бесплатно");
    }

    if (cartItems) {
      cartItems.innerHTML = "";
      Object.keys(cart).forEach(function (slug) {
        var li = document.createElement("li");
        li.className = "cart__item";

        var name = document.createElement("b");
        name.textContent = NAMES[slug] || slug;

        var qty = document.createElement("div");
        qty.className = "qty";
        qty.innerHTML =
          '<button type="button" data-minus aria-label="Убрать одно: ' +
          (NAMES[slug] || "") +
          '">−</button><span>' +
          cart[slug] +
          '</span><button type="button" data-plus aria-label="Добавить одно: ' +
          (NAMES[slug] || "") +
          '">+</button>';
        qty.querySelector("[data-minus]").addEventListener("click", function () {
          setQty(slug, cart[slug] - 1);
        });
        qty.querySelector("[data-plus]").addEventListener("click", function () {
          setQty(slug, cart[slug] + 1);
        });

        var price = document.createElement("span");
        price.className = "num";
        price.textContent = money((PRICES[slug] || 0) * cart[slug]);

        li.appendChild(name);
        li.appendChild(qty);
        li.appendChild(price);
        cartItems.appendChild(li);
      });
    }

    renderSummary();
  };

  var setQty = function (slug, qty) {
    if (qty <= 0) delete cart[slug];
    else cart[slug] = Math.min(qty, 99);
    save();
    renderCart();
  };

  var add = function (slug, qty) {
    setQty(slug, (cart[slug] || 0) + (qty || 1));
  };

  $$(".item__add").forEach(function (btn) {
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      add(btn.dataset.slug, 1);
      var old = btn.textContent;
      btn.textContent = "Добавлено";
      btn.disabled = true;
      window.setTimeout(function () {
        btn.textContent = old;
        btn.disabled = false;
      }, 1100);
    });
  });

  var cartToggle = $("#cart-toggle");
  if (cartToggle && cartEl) {
    cartToggle.addEventListener("click", function () {
      var open = cartEl.classList.toggle("is-open");
      cartToggle.setAttribute("aria-expanded", String(open));
    });
  }
  var cartClear = $("#cart-clear");
  if (cartClear) {
    cartClear.addEventListener("click", function () {
      cart = {};
      save();
      renderCart();
    });
  }
  var bag = $("#bag");
  if (bag && cartEl) {
    bag.addEventListener("click", function () {
      if (count() === 0) {
        var menu = $("#menu");
        if (menu) menu.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      cartEl.classList.add("is-open");
      if (cartToggle) cartToggle.setAttribute("aria-expanded", "true");
    });
  }

  /* -------------------------------------------------------------- набор - */

  var ORDER = DATA.assortment || [];
  var sizeBtns = $$(".size");
  var setSize = 12;

  var assortment = function (size) {
    var lines = {};
    for (var i = 0; i < size; i += 1) {
      var slug = ORDER[i % ORDER.length];
      lines[slug] = (lines[slug] || 0) + 1;
    }
    return lines;
  };

  var setPrice = function (size) {
    var lines = assortment(size);
    return Object.keys(lines).reduce(function (sum, slug) {
      return sum + (PRICES[slug] || 0) * lines[slug];
    }, 0);
  };

  var renderSet = function () {
    var price = setPrice(setSize);
    var el = $("#set-price");
    if (el) el.textContent = money(price);
    var meta = $("#set-meta");
    if (meta) {
      meta.textContent =
        setSize +
        " " +
        plural(setSize, ["печенье", "печенья", "печений"]) +
        " · " +
        ((setSize * (DATA.weight || 120)) / 1000).toFixed(2).replace(".", ",") +
        " кг · " +
        (price >= FREE_FROM ? "доставка бесплатно" : "доставка " + money(DELIVERY));
    }
    $$(".set-perks").forEach(function (list) {
      list.hidden = Number(list.dataset.size) !== setSize;
    });
  };

  sizeBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      setSize = Number(btn.dataset.size);
      sizeBtns.forEach(function (b) {
        b.setAttribute("aria-pressed", String(b === btn));
      });
      renderSet();
    });
  });

  var setAdd = $("#set-add");
  if (setAdd) {
    setAdd.addEventListener("click", function () {
      var lines = assortment(setSize);
      Object.keys(lines).forEach(function (slug) {
        add(slug, lines[slug]);
      });
      setAdd.textContent = "Добавили в корзину";
      window.setTimeout(function () {
        setAdd.textContent = "Собрать коробку";
      }, 1400);
    });
  }

  /* ------------------------------------------------------------ отзывы -- */

  var REVIEWS = DATA.reviews || [];
  var rIndex = 0;
  var rText = $("#review-text");
  var rName = $("#review-name");
  var rMeta = $("#review-meta");
  var rNow = $("#review-now");

  var renderReview = function () {
    if (!rText || !REVIEWS.length) return;
    rText.classList.add("is-fading");
    window.setTimeout(function () {
      var r = REVIEWS[rIndex];
      rText.textContent = "«" + r.text + "»";
      if (rName) rName.textContent = r.name;
      if (rMeta) rMeta.textContent = r.meta;
      if (rNow) rNow.textContent = rIndex + 1 + " / " + REVIEWS.length;
      rText.classList.remove("is-fading");
    }, 200);
  };

  var step = function (delta) {
    rIndex = (rIndex + delta + REVIEWS.length) % REVIEWS.length;
    renderReview();
  };
  var prev = $("#review-prev");
  var next = $("#review-next");
  if (prev) prev.addEventListener("click", function () { step(-1); });
  if (next) next.addEventListener("click", function () { step(1); });

  /* ------------------------------------------------------------- итоги -- */

  var renderSummary = function () {
    var sum = total();
    var n = count();
    var delivery = sum === 0 || sum >= FREE_FROM ? 0 : DELIVERY;
    var setText = function (id, value) {
      var el = $(id);
      if (el) el.textContent = value;
    };
    setText(
      "#sum-count",
      n > 0 ? n + " " + plural(n, ["печенье", "печенья", "печений"]) : "Корзина пуста",
    );
    setText("#sum-goods", money(sum));
    setText("#sum-delivery", delivery === 0 ? "бесплатно" : money(delivery));
    setText("#sum-total", money(sum + delivery));
  };

  /* -------------------------------------------------------------- форма - */

  var form = $("#order-form");
  var result = $("#order-result");

  var showError = function (input, message) {
    var box = input.closest(".field");
    var err = box ? box.querySelector(".err") : null;
    input.setAttribute("aria-invalid", message ? "true" : "false");
    if (err) err.textContent = message || "";
    return !message;
  };

  if (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = form.elements.name;
      var phone = form.elements.phone;
      var address = form.elements.address;
      var comment = form.elements.comment;

      var ok = true;
      ok = showError(name, name.value.trim().length < 2 ? "Как к вам обращаться?" : "") && ok;
      ok =
        showError(
          phone,
          /^\+?[0-9\s()-]{10,20}$/.test(phone.value.trim()) ? "" : "Проверьте номер телефона",
        ) && ok;
      ok =
        showError(address, address.value.trim().length < 5 ? "Куда привезти заказ?" : "") && ok;

      if (!ok) {
        var bad = form.querySelector('[aria-invalid="true"]');
        if (bad) bad.focus();
        return;
      }

      var lines = Object.keys(cart).map(function (slug) {
        return (NAMES[slug] || slug) + " × " + cart[slug];
      });
      var sum = total();
      var delivery = sum === 0 || sum >= FREE_FROM ? 0 : DELIVERY;

      var message = [
        "Заказ с сайта КУКИС",
        "Имя: " + name.value.trim(),
        "Телефон: " + phone.value.trim(),
        "Адрес: " + address.value.trim(),
        lines.length ? "Состав: " + lines.join(", ") : "Состав: соберём по телефону",
        lines.length ? "Сумма: " + money(sum + delivery) : "",
        comment.value.trim() ? "Комментарий: " + comment.value.trim() : "",
      ]
        .filter(Boolean)
        .join("\n");

      if (result) {
        $("#result-msg").textContent = message;
        var tg = $("#result-tg");
        if (tg && TELEGRAM) {
          tg.href = "https://t.me/" + TELEGRAM + "?text=" + encodeURIComponent(message);
        }
        var tel = $("#result-tel");
        if (tel) tel.href = "tel:" + (DATA.phoneHref || "");
        result.hidden = false;
        result.scrollIntoView({ behavior: "smooth", block: "center" });
        var focusable = result.querySelector("a, button");
        if (focusable) focusable.focus({ preventScroll: true });
      }
    });
  }

  var copy = $("#result-copy");
  if (copy) {
    copy.addEventListener("click", function () {
      var text = $("#result-msg").textContent;
      var done = function () {
        copy.textContent = "Скопировано";
        window.setTimeout(function () {
          copy.textContent = "Скопировать заказ";
        }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, done);
      } else {
        var ta = document.createElement("textarea");
        ta.value = text;
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand("copy");
        } catch (err) {
          /* ничего страшного: текст виден на экране и его можно выделить */
        }
        document.body.removeChild(ta);
        done();
      }
    });
  }

  /* ------------------------------------------------------ живая партия -- */

  var batchEl = $("#batch");
  if (batchEl) {
    var batches = DATA.batches || [];
    var tick = function () {
      var now = new Date();
      var h = now.getHours();
      var m = now.getMinutes();
      var next = null;
      for (var i = 0; i < batches.length; i += 1) {
        if (batches[i] > h || (batches[i] === h && m === 0)) {
          next = batches[i];
          break;
        }
      }
      if (next === null) {
        batchEl.textContent = "первая партия завтра в 07:00";
      } else if (next === h) {
        batchEl.textContent = "партия выходит из печи прямо сейчас";
      } else {
        var mins = (next - h) * 60 - m;
        batchEl.textContent =
          mins <= 60
            ? "следующая партия через " + mins + " мин"
            : "следующая партия в " + (next < 10 ? "0" : "") + next + ":00";
      }
    };
    tick();
    window.setInterval(tick, 60000);
  }

  renderCart();
  renderSet();
  renderReview();
})();
