const reservationLink = document.querySelector('.menu-button');
const reservationHeading = document.getElementById('reservation');

reservationLink.addEventListener('click', (event) => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  reservationHeading.focus({ preventScroll: true });
});

const menuPreview = document.querySelector('.menu-preview');
const previewImage = menuPreview.querySelector('.menu-preview-image');
const previewName = document.getElementById('menu-preview-name');
const previewPrice = document.getElementById('menu-preview-price');

for (const button of document.querySelectorAll('.menu-photo-button')) {
  button.addEventListener('click', () => {
    const photo = button.querySelector('img');
    const caption = button.nextElementSibling;

    previewImage.src = photo.currentSrc || photo.src;
    previewImage.alt = photo.alt;
    previewName.textContent = caption.querySelector('strong').textContent;
    previewPrice.textContent = caption.querySelector('span').textContent;

    button.focus({ preventScroll: true });
    menuPreview.showModal();
  });
}

menuPreview.addEventListener('click', (event) => {
  if (event.target === menuPreview) menuPreview.close();
});

const reservationForm = document.querySelector('.reservation-form');
const reservationList = document.querySelector('.reservation-list');
const reservationStatus = document.querySelector('.reservation-status');
const reservationSave = document.querySelector('.reservation-save');
const reservationStorageKey = 'roastery-gangneung.reservations';
const { nickname, menu, quantity, time } = reservationForm.elements;
let editingReservationId = null;

function readReservations() {
  const reservations = JSON.parse(localStorage.getItem(reservationStorageKey) ?? '[]');
  return reservations.map((reservation, index) => ({
    ...reservation,
    id: reservation.id ?? `saved-${index}`,
  }));
}

function renderReservations(reservations) {
  const items = reservations.map((reservation) => {
    const item = document.createElement('li');
    const summary = document.createElement('div');
    const name = document.createElement('strong');
    const count = document.createElement('span');
    const pickup = document.createElement('span');
    const actions = document.createElement('div');
    const edit = document.createElement('button');
    const remove = document.createElement('button');

    name.textContent = reservation.menu;
    count.textContent = `${reservation.quantity}개`;
    pickup.textContent = `찾을 시간 ${reservation.time || '미정'}`;

    edit.type = remove.type = 'button';
    edit.textContent = '고치기';
    remove.textContent = '지우기';
    edit.setAttribute('aria-label', `${reservation.menu} 예약 메모 고치기`);
    remove.setAttribute('aria-label', `${reservation.menu} 예약 메모 지우기`);
    edit.addEventListener('click', () => editReservation(reservation));
    remove.addEventListener('click', () => removeReservation(reservation.id));

    summary.className = 'reservation-summary';
    actions.className = 'reservation-actions';
    summary.append(name, count, pickup);
    actions.append(edit, remove);
    item.append(summary, actions);
    return item;
  });
  reservationList.replaceChildren(...items);
}

function updateReservations(change) {
  let reservations;
  try {
    reservations = change(readReservations());
    localStorage.setItem(reservationStorageKey, JSON.stringify(reservations));
  } catch {
    reservationStatus.textContent = '이 브라우저에 변경 내용을 저장할 수 없습니다.';
    return false;
  }
  renderReservations(reservations);
  return true;
}

function editReservation(reservation) {
  editingReservationId = reservation.id;
  nickname.value = reservation.nickname;
  menu.value = reservation.menu;
  quantity.value = reservation.quantity;
  time.value = reservation.time;
  for (const field of [nickname, menu, quantity, time]) showReservationError(field, '');
  reservationSave.textContent = '변경 저장';
  reservationStatus.textContent = '예약 메모를 고치는 중입니다.';
  nickname.focus({ preventScroll: true });
  nickname.scrollIntoView({ block: 'center' });
}

function resetReservationForm() {
  editingReservationId = null;
  reservationForm.reset();
  reservationSave.textContent = '저장';
  for (const field of [nickname, menu, quantity, time]) showReservationError(field, '');
}

function removeReservation(id) {
  let index;
  const saved = updateReservations((reservations) => {
    index = reservations.findIndex((reservation) => reservation.id === id);
    return reservations.filter((reservation) => reservation.id !== id);
  });
  if (!saved) return;

  if (editingReservationId === id) resetReservationForm();
  reservationStatus.textContent = '예약 메모를 지웠습니다.';
  const nextRow = reservationList.children[index] ?? reservationList.lastElementChild;
  const nextButton = nextRow?.querySelector('.reservation-actions button:last-child') ?? reservationSave;
  nextButton.focus();
}

function showReservationError(field, message) {
  const error = document.getElementById(field.getAttribute('aria-describedby'));
  error.textContent = message;
  error.hidden = !message;
  if (message) field.setAttribute('aria-invalid', 'true');
  else field.removeAttribute('aria-invalid');
}

function reservationErrors() {
  const alias = nickname.value.trim();
  const count = quantity.valueAsNumber;
  const countOutOfRange = quantity.validity.badInput || (!quantity.validity.valueMissing &&
    (!Number.isInteger(count) || count < 1 || count > 10));

  return [
    [nickname, !alias ? '별명을 입력해 주세요.' : alias.length > 20 ? '별명은 20자까지 입력해 주세요.' : ''],
    [menu, menu.validity.valueMissing ? '메뉴를 선택해 주세요.' : ''],
    [quantity, countOutOfRange ? '개수는 1~10 사이의 정수로 입력해 주세요.' :
      quantity.validity.valueMissing ? '개수를 입력해 주세요.' : ''],
    [time, time.validity.badInput ? '찾을 시간을 올바르게 입력해 주세요.' : ''],
  ];
}

try {
  renderReservations(readReservations());
} catch {
  reservationStatus.textContent = '저장한 메모를 불러올 수 없습니다.';
}

reservationForm.addEventListener('input', (event) => {
  const field = event.target;
  if (!field.hasAttribute('aria-invalid')) return;
  const entry = reservationErrors().find(([input]) => input === field);
  if (entry) showReservationError(...entry);
});

reservationForm.addEventListener('submit', (event) => {
  event.preventDefault();
  reservationStatus.textContent = '';

  const errors = reservationErrors();
  for (const [field, message] of errors) showReservationError(field, message);
  const firstError = errors.find(([, message]) => message);
  if (firstError) {
    firstError[0].focus();
    return;
  }

  const editing = editingReservationId !== null;
  let found = !editing;
  const saved = updateReservations((reservations) => {
    const reservation = {
      id: editingReservationId ?? crypto.randomUUID(),
      nickname: nickname.value.trim(),
      menu: menu.value,
      quantity: quantity.valueAsNumber,
      time: time.value,
    };
    if (!editing) return [reservation, ...reservations];

    const index = reservations.findIndex((item) => item.id === editingReservationId);
    if (index >= 0) {
      reservations[index] = reservation;
      found = true;
    }
    return reservations;
  });
  if (!saved) return;

  resetReservationForm();
  if (!found) reservationStatus.textContent = '고치려던 예약 메모가 이미 지워졌습니다.';
  else reservationStatus.textContent = editing ? '예약 메모를 고쳤습니다.' : '예약 메모를 저장했습니다.';
});
