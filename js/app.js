const STORAGE_KEY = "cliniccare_appointments_v1";
const ADMIN_SESSION_KEY = "cliniccare_admin_mode_v1";
const ADMIN_PASSCODE = "admin123";
const VN_PHONE_REGEX = /^0(3|5|7|8|9)\d{8}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const DOCTORS = [
  {
    name: "BS.CKI Nguyễn Minh Tuấn",
    department: "Nội",
    slot: "Sáng: 08:00 - 11:30",
    room: "Phòng 102 — Tầng 1",
  },
  {
    name: "ThS.BS Lê Hoàng Nam",
    department: "Ngoại",
    slot: "Chiều: 13:30 - 17:00",
    room: "Phòng 205 — Tầng 2",
  },
  {
    name: "BS.CKII Phạm Thu Hà",
    department: "Nhi",
    slot: "Sáng: 08:00 - 11:30",
    room: "Phòng 108 — Tầng 1",
  },
  {
    name: "BS. Trần Quốc Bảo",
    department: "Răng Hàm Mặt",
    slot: "Chiều: 13:30 - 17:00",
    room: "Phòng 301 — Tầng 3",
  },
];

let appointments = loadAppointments();
let isAdmin = sessionStorage.getItem(ADMIN_SESSION_KEY) === "true";

// --- Helper Functions ---

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysToToday(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDateDisplay(isoDate) {
  const [y, m, d] = isoDate.split("-");
  return `${d}/${m}/${y}`;
}

/**
 * Tạo mã lịch hẹn tự động theo cấu trúc: CC-[4 chữ số ngẫu nhiên]-[NgàyThángNăm]
 */
function generateAppointmentCode(isoDate) {
  const randomFour = String(Math.floor(1000 + Math.random() * 9000));
  const [y, m, d] = isoDate.split("-");
  return `CC-${randomFour}-${d}${m}${y}`;
}

function loadAppointments() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (err) {
    console.error("Không thể đọc dữ liệu từ localStorage:", err);
    return [];
  }
}

function saveAppointments() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(appointments));
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// --- View Switching ---

function switchView(viewId) {
  document.querySelectorAll(".view-section").forEach((sec) => {
    sec.classList.toggle("active", sec.id === viewId);
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === viewId);
  });

  if (viewId === "admin-view") renderAppointmentsTable();
  if (viewId === "insight-view") renderInsights();
}

// --- Custom Modal ---

const modalBackdrop = document.getElementById("custom-modal");
const modalTitleEl = document.getElementById("modal-title");
const modalBodyEl = document.getElementById("modal-body");
const modalFooterEl = document.getElementById("modal-footer");

function closeModal() {
  modalBackdrop.classList.add("hidden");
}

function openModal({ title, bodyHtml, buttons }) {
  modalTitleEl.textContent = title;
  modalBodyEl.innerHTML = bodyHtml;
  modalFooterEl.innerHTML = "";

  buttons.forEach((btnCfg) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `btn ${btnCfg.className || "btn-outline"}`;
    btn.textContent = btnCfg.label;
    btn.addEventListener("click", () => {
      if (btnCfg.onClick) btnCfg.onClick();
      if (btnCfg.closeOnClick !== false) closeModal();
    });
    modalFooterEl.appendChild(btn);
  });

  modalBackdrop.classList.remove("hidden");
}

document.getElementById("modal-close-x").addEventListener("click", closeModal);
modalBackdrop.addEventListener("click", (e) => {
  if (e.target === modalBackdrop) closeModal();
});
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !modalBackdrop.classList.contains("hidden")) {
    closeModal();
  }
});

// --- Admin Role Management ---

const adminAuthBtn = document.getElementById("admin-auth-btn");

function setAdminState(nextState) {
  isAdmin = nextState;
  sessionStorage.setItem(ADMIN_SESSION_KEY, String(nextState));
  syncRoleUI();
  renderAppointmentsTable();
  renderInsights();
}

function openAdminLoginModal() {
  openModal({
    title: "Đăng nhập Chế độ Quản trị (Admin)",
    bodyHtml: `
      <form id="admin-login-form">
        <p style="margin-top: 0; color: var(--text-muted);">
          Chỉ Bác sĩ / Quản trị viên mới có quyền xem toàn bộ danh sách bệnh nhân, xác nhận lịch khám và xem thống kê phòng khám.
        </p>
        <label for="admin-pass-input" style="font-weight: 600; font-size: 0.9rem;">Mật khẩu quản trị</label>
        <input
          id="admin-pass-input"
          class="modal-input"
          type="password"
          placeholder="Nhập mật khẩu quản trị..."
          autocomplete="off"
        />
        <small style="display: block; margin-top: 0.45rem; color: var(--text-muted);">
          Gợi ý mật khẩu demo (dành cho giảng viên chấm bài): <code>admin123</code>
        </small>
        <small id="admin-login-error" class="error-msg" style="display: block; margin-top: 0.35rem;"></small>
      </form>
    `,
    buttons: [
      {
        label: "Xác nhận đăng nhập",
        className: "btn-primary",
        closeOnClick: false,
        onClick: handleAdminLoginSubmit,
      },
      { label: "Hủy", className: "btn-outline" },
    ],
  });

  const passInput = document.getElementById("admin-pass-input");
  const loginForm = document.getElementById("admin-login-form");
  if (passInput) passInput.focus();
  if (loginForm) {
    loginForm.addEventListener("submit", (e) => {
      e.preventDefault();
      handleAdminLoginSubmit();
    });
  }
}

function handleAdminLoginSubmit() {
  const passInput = document.getElementById("admin-pass-input");
  const errorEl = document.getElementById("admin-login-error");
  if (!passInput) return;

  if (passInput.value.trim() === ADMIN_PASSCODE) {
    setAdminState(true);
    closeModal();
  } else {
    errorEl.textContent = "Mật khẩu không đúng. Vui lòng thử lại (gợi ý: admin123).";
    passInput.focus();
    passInput.select();
  }
}

function handleAdminToggleClick() {
  if (isAdmin) {
    setAdminState(false);
  } else {
    openAdminLoginModal();
  }
}

function syncRoleUI() {
  if (isAdmin) {
    adminAuthBtn.textContent = "Chế độ Admin: Đang bật · Đăng xuất";
    adminAuthBtn.classList.add("is-admin");
  } else {
    adminAuthBtn.textContent = "Đăng nhập Quản trị";
    adminAuthBtn.classList.remove("is-admin");
  }
  updateCountBadge();
}

adminAuthBtn.addEventListener("click", handleAdminToggleClick);

// --- View 1: Booking Form & Validation ---

const bookingForm = document.getElementById("booking-form");
const visitDateInput = document.getElementById("visit-date");

function syncMinDate() {
  visitDateInput.min = getTodayDateString();
}

function setFieldError(inputId, message) {
  const input = document.getElementById(inputId);
  const group = input.closest(".form-group");
  const errorEl = document.querySelector(`[data-error-for="${inputId}"]`);
  if (message) {
    group.classList.add("has-error");
    errorEl.textContent = message;
  } else {
    group.classList.remove("has-error");
    errorEl.textContent = "";
  }
}

function clearAllErrors() {
  ["patient-name", "patient-phone", "patient-email", "department", "visit-date", "time-slot", "symptoms"].forEach(
    (id) => setFieldError(id, "")
  );
}

function validateBookingForm() {
  clearAllErrors();
  let isValid = true;

  const patientName = document.getElementById("patient-name").value.trim();
  const patientPhone = document.getElementById("patient-phone").value.trim();
  const patientEmail = document.getElementById("patient-email").value.trim();
  const department = document.getElementById("department").value;
  const visitDate = document.getElementById("visit-date").value;
  const timeSlot = document.getElementById("time-slot").value;
  const symptoms = document.getElementById("symptoms").value.trim();

  if (!patientName) {
    setFieldError("patient-name", "Vui lòng nhập họ tên bệnh nhân.");
    isValid = false;
  } else if (patientName.length < 2) {
    setFieldError("patient-name", "Họ tên phải có ít nhất 2 ký tự.");
    isValid = false;
  }

  if (!patientPhone) {
    setFieldError("patient-phone", "Vui lòng nhập số điện thoại.");
    isValid = false;
  } else if (!VN_PHONE_REGEX.test(patientPhone)) {
    setFieldError("patient-phone", "Số điện thoại phải gồm 10 chữ số, đúng đầu số Việt Nam (VD: 0901234567).");
    isValid = false;
  }

  if (!patientEmail) {
    setFieldError("patient-email", "Vui lòng nhập địa chỉ email.");
    isValid = false;
  } else if (!EMAIL_REGEX.test(patientEmail)) {
    setFieldError("patient-email", "Định dạng email không hợp lệ.");
    isValid = false;
  }

  if (!department) {
    setFieldError("department", "Vui lòng chọn khoa khám.");
    isValid = false;
  }

  const todayStr = getTodayDateString();
  if (!visitDate) {
    setFieldError("visit-date", "Vui lòng chọn ngày khám.");
    isValid = false;
  } else if (visitDate < todayStr) {
    setFieldError("visit-date", "Không được chọn ngày khám trong quá khứ.");
    isValid = false;
  }

  if (!timeSlot) {
    setFieldError("time-slot", "Vui lòng chọn khung giờ khám.");
    isValid = false;
  }

  if (!symptoms) {
    setFieldError("symptoms", "Vui lòng mô tả triệu chứng bệnh.");
    isValid = false;
  }

  if (!isValid) return null;

  return {
    id: generateAppointmentCode(visitDate),
    patientName,
    patientPhone,
    patientEmail,
    department,
    visitDate,
    timeSlot,
    symptoms,
    status: "Chờ xác nhận",
    createdAt: new Date().toISOString(),
  };
}

bookingForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const newAppointment = validateBookingForm();
  if (!newAppointment) return;

  appointments.push(newAppointment);
  saveAppointments();
  updateCountBadge();
  bookingForm.reset();
  syncMinDate();

  openModal({
    title: "Đặt lịch khám thành công",
    bodyHtml: `
      <p style="margin-top: 0;">Lịch hẹn của bệnh nhân <strong>${escapeHtml(newAppointment.patientName)}</strong> đã được ghi nhận vào hệ thống.</p>
      <div class="modal-code-box">
        <span>Mã lịch hẹn của bạn</span>
        <strong>${escapeHtml(newAppointment.id)}</strong>
      </div>
      <div class="slip-grid">
        <div><strong>Khoa khám:</strong> ${escapeHtml(newAppointment.department)}</div>
        <div><strong>Ngày khám:</strong> ${formatDateDisplay(newAppointment.visitDate)}</div>
        <div><strong>Khung giờ:</strong> ${escapeHtml(newAppointment.timeSlot)}</div>
        <div><strong>Trạng thái:</strong> ${escapeHtml(newAppointment.status)}</div>
      </div>
    `,
    buttons: [
      {
        label: "Tra cứu lịch vừa đặt",
        className: "btn-primary",
        onClick: () => {
          if (!isAdmin) searchInput.value = newAppointment.id;
          switchView("admin-view");
        },
      },
      { label: "Đóng", className: "btn-outline" },
    ],
  });
});

document.getElementById("reset-form-btn").addEventListener("click", () => {
  clearAllErrors();
  syncMinDate();
});

// --- View 2: Search, Status Update & Sort ---

const roleBanner = document.getElementById("role-banner");
const adminSubtitle = document.getElementById("admin-subtitle");
const searchInput = document.getElementById("search-input");
const sortSelect = document.getElementById("sort-date");
const adminTableWrap = document.getElementById("admin-table-wrap");
const tbody = document.getElementById("appointments-tbody");
const emptyState = document.getElementById("empty-state");
const emptyStateMsg = document.getElementById("empty-state-msg");
const seedEmptyBtn = document.getElementById("seed-empty-btn");
const emptyAdminLoginBtn = document.getElementById("empty-admin-login-btn");

function getStatusClass(status) {
  if (status === "Đã xác nhận") return "status-confirmed";
  if (status === "Đã hủy") return "status-cancelled";
  return "status-pending";
}

function updateAppointmentStatus(id, nextStatus) {
  const target = appointments.find((item) => item.id === id);
  if (!target) return;
  target.status = nextStatus;
  saveAppointments();
  renderAppointmentsTable();
  renderInsights();
}

function confirmClientCancel(id) {
  openModal({
    title: "Xác nhận hủy lịch khám",
    bodyHtml: `<p style="margin: 0;">Bạn có chắc muốn hủy lịch hẹn <strong>${escapeHtml(id)}</strong> không?</p>`,
    buttons: [
      {
        label: "Đồng ý hủy lịch",
        className: "btn-cancel",
        onClick: () => updateAppointmentStatus(id, "Đã hủy"),
      },
      { label: "Giữ lại lịch", className: "btn-outline" },
    ],
  });
}

function showAppointmentSlip(id) {
  const item = appointments.find((entry) => entry.id === id);
  if (!item) return;

  openModal({
    title: `Phiếu hẹn khám — ${item.id}`,
    bodyHtml: `
      <div class="slip-grid">
        <div><strong>Mã lịch hẹn:</strong> ${escapeHtml(item.id)}</div>
        <div><strong>Họ tên bệnh nhân:</strong> ${escapeHtml(item.patientName)}</div>
        <div><strong>Số điện thoại:</strong> ${escapeHtml(item.patientPhone)}</div>
        <div><strong>Email:</strong> ${escapeHtml(item.patientEmail)}</div>
        <div><strong>Khoa khám:</strong> ${escapeHtml(item.department)}</div>
        <div><strong>Ngày giờ khám:</strong> ${formatDateDisplay(item.visitDate)} (${escapeHtml(item.timeSlot)})</div>
        <div><strong>Triệu chứng:</strong> ${escapeHtml(item.symptoms)}</div>
        <div><strong>Trạng thái:</strong> ${escapeHtml(item.status)}</div>
      </div>
    `,
    buttons: [
      {
        label: "In phiếu hẹn",
        className: "btn-primary",
        closeOnClick: false,
        onClick: () => window.print(),
      },
      { label: "Đóng", className: "btn-outline" },
    ],
  });
}

function renderRoleBanner() {
  if (isAdmin) {
    roleBanner.className = "role-banner is-admin";
    roleBanner.innerHTML = `
      <div>
        <strong>Chế độ Quản trị (Admin):</strong> Bạn đang xem toàn bộ danh sách lịch hẹn, có quyền tìm kiếm, sắp xếp và <strong>Xác nhận / Hủy lịch</strong>.
      </div>
      <button type="button" class="btn btn-sm btn-outline" id="banner-logout-btn">Đăng xuất Admin</button>
    `;
    document.getElementById("banner-logout-btn").addEventListener("click", () => setAdminState(false));
    adminSubtitle.textContent = "Tra cứu theo SĐT hoặc Mã lịch hẹn, chuyển trạng thái và sắp xếp theo ngày khám.";
    searchInput.placeholder = "Tìm theo SĐT hoặc Mã (VD: CC-4829...)";
  } else {
    roleBanner.className = "role-banner";
    roleBanner.innerHTML = `
      <div>
        <strong>Chế độ Khách hàng (Tra cứu cá nhân):</strong> Để bảo mật thông tin bệnh nhân khác, vui lòng nhập chính xác <strong>Số điện thoại</strong> hoặc <strong>Mã lịch hẹn</strong> của bạn. Chỉ Quản trị viên mới được duyệt xác nhận lịch.
      </div>
      <button type="button" class="btn btn-sm btn-primary" id="banner-login-btn">Đăng nhập Quản trị</button>
    `;
    document.getElementById("banner-login-btn").addEventListener("click", openAdminLoginModal);
    adminSubtitle.textContent = "Nhập đúng Số điện thoại (10 số) hoặc Mã lịch hẹn của bạn để tra cứu.";
    searchInput.placeholder = "Nhập đúng SĐT (09...) hoặc Mã CC-XXXX-DDMMYYYY";
  }
}

function renderAppointmentsTable() {
  renderRoleBanner();
  updateCountBadge();

  const rawQuery = searchInput.value.trim();
  const query = rawQuery.toLowerCase();
  const sortDir = sortSelect.value;

  let filtered = [];
  if (isAdmin) {
    filtered = appointments.filter((item) => {
      if (!query) return true;
      return (
        item.patientPhone.toLowerCase().includes(query) ||
        item.id.toLowerCase().includes(query)
      );
    });
  } else if (query) {
    // Chế độ khách hàng: chỉ trả về lịch khớp chính xác SĐT hoặc Mã lịch hẹn để bảo mật
    filtered = appointments.filter(
      (item) =>
        item.patientPhone.toLowerCase() === query ||
        item.id.toLowerCase() === query
    );
  }

  filtered.sort((a, b) => {
    if (a.visitDate === b.visitDate) return a.timeSlot.localeCompare(b.timeSlot);
    return sortDir === "asc"
      ? a.visitDate.localeCompare(b.visitDate)
      : b.visitDate.localeCompare(a.visitDate);
  });

  tbody.innerHTML = "";

  if (filtered.length === 0) {
    adminTableWrap.classList.add("hidden");
    emptyState.classList.remove("hidden");

    if (isAdmin) {
      emptyStateMsg.textContent = "Chưa có lịch hẹn nào phù hợp với điều kiện tìm kiếm.";
      seedEmptyBtn.classList.remove("hidden");
      emptyAdminLoginBtn.classList.add("hidden");
    } else if (!query) {
      emptyStateMsg.textContent =
        "Vui lòng nhập chính xác Số điện thoại hoặc Mã lịch hẹn vào ô tìm kiếm phía trên để xem lịch khám của bạn, hoặc đăng nhập Quản trị để quản lý toàn bộ danh sách.";
      seedEmptyBtn.classList.add("hidden");
      emptyAdminLoginBtn.classList.remove("hidden");
    } else {
      emptyStateMsg.textContent = `Không tìm thấy lịch hẹn khớp với "${rawQuery}". Hãy kiểm tra lại SĐT hoặc Mã lịch hẹn.`;
      seedEmptyBtn.classList.add("hidden");
      emptyAdminLoginBtn.classList.remove("hidden");
    }
    return;
  }

  adminTableWrap.classList.remove("hidden");
  emptyState.classList.add("hidden");

  filtered.forEach((item) => {
    const tr = document.createElement("tr");
    const isPending = item.status === "Chờ xác nhận";

    let actionButtons = "";
    if (isAdmin) {
      actionButtons = isPending
        ? `<button type="button" class="btn btn-sm btn-confirm" data-action="confirm" data-id="${escapeHtml(item.id)}">Xác nhận</button>
           <button type="button" class="btn btn-sm btn-cancel" data-action="cancel" data-id="${escapeHtml(item.id)}">Hủy lịch</button>
           <button type="button" class="btn btn-sm btn-outline" data-action="detail" data-id="${escapeHtml(item.id)}">Xem phiếu</button>`
        : `<button type="button" class="btn btn-sm btn-outline" data-action="detail" data-id="${escapeHtml(item.id)}">Xem phiếu</button>`;
    } else {
      actionButtons = isPending
        ? `<button type="button" class="btn btn-sm btn-outline" data-action="detail" data-id="${escapeHtml(item.id)}">Xem phiếu</button>
           <button type="button" class="btn btn-sm btn-cancel" data-action="client-cancel" data-id="${escapeHtml(item.id)}">Tự hủy lịch</button>`
        : `<button type="button" class="btn btn-sm btn-outline" data-action="detail" data-id="${escapeHtml(item.id)}">Xem phiếu</button>`;
    }

    tr.innerHTML = `
      <td><span class="code-badge">${escapeHtml(item.id)}</span></td>
      <td><strong>${escapeHtml(item.patientName)}</strong></td>
      <td>${escapeHtml(item.patientPhone)}</td>
      <td>${escapeHtml(item.department)}</td>
      <td>
        <div>${formatDateDisplay(item.visitDate)}</div>
        <small style="color: var(--text-muted);">${escapeHtml(item.timeSlot)}</small>
      </td>
      <td><span class="status-badge ${getStatusClass(item.status)}">${escapeHtml(item.status)}</span></td>
      <td><div class="row-actions">${actionButtons}</div></td>
    `;
    tbody.appendChild(tr);
  });
}

tbody.addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-action]");
  if (!btn) return;
  const { action, id } = btn.dataset;
  if (action === "confirm" && isAdmin) updateAppointmentStatus(id, "Đã xác nhận");
  if (action === "cancel" && isAdmin) updateAppointmentStatus(id, "Đã hủy");
  if (action === "client-cancel") confirmClientCancel(id);
  if (action === "detail") showAppointmentSlip(id);
});

searchInput.addEventListener("input", renderAppointmentsTable);
sortSelect.addEventListener("change", renderAppointmentsTable);
document.getElementById("goto-booking-btn").addEventListener("click", () => switchView("client-view"));
emptyAdminLoginBtn.addEventListener("click", openAdminLoginModal);

// --- View 3: Insights, Doctor Schedule & Sample Data ---

const navCountBadge = document.getElementById("nav-count-badge");
const insightAdminActions = document.getElementById("insight-admin-actions");
const insightLockedBox = document.getElementById("insight-locked-box");
const adminAnalyticsSection = document.getElementById("admin-analytics-section");
const deptChartCard = document.getElementById("dept-chart-card");
const doctorCard = document.getElementById("doctor-card");

function updateCountBadge() {
  if (isAdmin) {
    navCountBadge.textContent = appointments.length;
    navCountBadge.classList.remove("hidden");
  } else {
    navCountBadge.classList.add("hidden");
  }
}

function renderInsights() {
  if (!isAdmin) {
    insightAdminActions.classList.add("hidden");
    insightLockedBox.classList.remove("hidden");
    adminAnalyticsSection.classList.add("hidden");
    deptChartCard.classList.add("hidden");
    doctorCard.style.gridColumn = "1 / -1";
    return;
  }

  insightAdminActions.classList.remove("hidden");
  insightLockedBox.classList.add("hidden");
  adminAnalyticsSection.classList.remove("hidden");
  deptChartCard.classList.remove("hidden");
  doctorCard.style.gridColumn = "";

  const total = appointments.length;
  const pending = appointments.filter((a) => a.status === "Chờ xác nhận").length;
  const confirmed = appointments.filter((a) => a.status === "Đã xác nhận").length;
  const cancelled = appointments.filter((a) => a.status === "Đã hủy").length;

  document.getElementById("kpi-total").textContent = total;
  document.getElementById("kpi-pending").textContent = pending;
  document.getElementById("kpi-confirmed").textContent = confirmed;
  document.getElementById("kpi-cancelled").textContent = cancelled;

  const departments = ["Nội", "Ngoại", "Nhi", "Răng Hàm Mặt"];
  const chartEl = document.getElementById("dept-chart");
  chartEl.innerHTML = "";

  departments.forEach((dept) => {
    const count = appointments.filter((a) => a.department === dept).length;
    const pct = total > 0 ? Math.round((count / total) * 100) : 0;

    const row = document.createElement("div");
    row.className = "dept-row";
    row.innerHTML = `
      <div class="dept-row-top">
        <span>Khoa ${escapeHtml(dept)}</span>
        <span>${count} lịch (${pct}%)</span>
      </div>
      <div class="bar-track">
        <div class="bar-fill" style="width: ${pct}%;"></div>
      </div>
    `;
    chartEl.appendChild(row);
  });
}

function renderDoctorSchedule() {
  const listEl = document.getElementById("doctor-list");
  listEl.innerHTML = "";

  DOCTORS.forEach((doc) => {
    const card = document.createElement("div");
    card.className = "doctor-item";
    card.innerHTML = `
      <div class="doctor-meta">
        <h4>${escapeHtml(doc.name)} — Khoa ${escapeHtml(doc.department)}</h4>
        <p>${escapeHtml(doc.slot)} &middot; ${escapeHtml(doc.room)}</p>
      </div>
      <button type="button" class="btn btn-sm btn-primary" data-dept="${escapeHtml(doc.department)}" data-slot="${escapeHtml(doc.slot)}">
        Đặt lịch ngay
      </button>
    `;
    listEl.appendChild(card);
  });

  listEl.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-dept]");
    if (!btn) return;
    document.getElementById("department").value = btn.dataset.dept;
    document.getElementById("time-slot").value = btn.dataset.slot;
    switchView("client-view");
    document.getElementById("patient-name").focus();
  });
}

function seedSampleAppointments() {
  if (!isAdmin) return;
  const d1 = addDaysToToday(1);
  const d2 = addDaysToToday(2);
  const d3 = addDaysToToday(3);
  const d4 = addDaysToToday(0);

  const samples = [
    {
      id: generateAppointmentCode(d1),
      patientName: "Nguyễn Minh Khang",
      patientPhone: "0901234567",
      patientEmail: "khang.nguyen@email.com",
      department: "Nội",
      visitDate: d1,
      timeSlot: "Sáng: 08:00 - 11:30",
      symptoms: "Đau đầu nhẹ và chóng mặt vào buổi sáng.",
      status: "Chờ xác nhận",
      createdAt: new Date().toISOString(),
    },
    {
      id: generateAppointmentCode(d2),
      patientName: "Trần Thị Ngọc Lan",
      patientPhone: "0912345678",
      patientEmail: "lan.tran@email.com",
      department: "Răng Hàm Mặt",
      visitDate: d2,
      timeSlot: "Chiều: 13:30 - 17:00",
      symptoms: "Đau răng hàm dưới bên phải khi nhai.",
      status: "Đã xác nhận",
      createdAt: new Date().toISOString(),
    },
    {
      id: generateAppointmentCode(d3),
      patientName: "Lê Gia Huy",
      patientPhone: "0987654321",
      patientEmail: "huy.le@email.com",
      department: "Nhi",
      visitDate: d3,
      timeSlot: "Sáng: 08:00 - 11:30",
      symptoms: "Trẻ sốt nhẹ 38 độ và ho khan 2 ngày.",
      status: "Chờ xác nhận",
      createdAt: new Date().toISOString(),
    },
    {
      id: generateAppointmentCode(d4),
      patientName: "Phạm Anh Thư",
      patientPhone: "0389123456",
      patientEmail: "thu.pham@email.com",
      department: "Ngoại",
      visitDate: d4,
      timeSlot: "Chiều: 13:30 - 17:00",
      symptoms: "Đau khớp gối phải sau khi chơi thể thao.",
      status: "Đã hủy",
      createdAt: new Date().toISOString(),
    },
  ];

  appointments = [...appointments, ...samples];
  saveAppointments();
  updateCountBadge();
  renderAppointmentsTable();
  renderInsights();

  openModal({
    title: "Đã nạp dữ liệu mẫu",
    bodyHtml: `<p style="margin: 0;">Hệ thống đã thêm <strong>4 lịch hẹn mẫu</strong> vào <code>localStorage</code> để kiểm thử tìm kiếm, lọc và sắp xếp.</p>`,
    buttons: [
      {
        label: "Mở bảng Quản lý",
        className: "btn-primary",
        onClick: () => switchView("admin-view"),
      },
      { label: "Đóng", className: "btn-outline" },
    ],
  });
}

document.getElementById("insight-login-btn").addEventListener("click", openAdminLoginModal);
document.getElementById("seed-data-btn").addEventListener("click", seedSampleAppointments);
document.getElementById("seed-empty-btn").addEventListener("click", seedSampleAppointments);

document.getElementById("clear-data-btn").addEventListener("click", () => {
  if (!isAdmin) return;
  openModal({
    title: "Xác nhận xóa dữ liệu",
    bodyHtml: `<p style="margin: 0;">Bạn có chắc muốn xóa toàn bộ <strong>${appointments.length} lịch hẹn</strong> đang lưu trong <code>localStorage</code> không?</p>`,
    buttons: [
      {
        label: "Xóa toàn bộ",
        className: "btn-cancel",
        onClick: () => {
          appointments = [];
          saveAppointments();
          updateCountBadge();
          renderAppointmentsTable();
          renderInsights();
        },
      },
      { label: "Hủy bỏ", className: "btn-outline" },
    ],
  });
});

// --- Init ---

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => switchView(btn.dataset.view));
});

syncMinDate();
syncRoleUI();
renderDoctorSchedule();
renderAppointmentsTable();
renderInsights();
