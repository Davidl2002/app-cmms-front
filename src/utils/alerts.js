export function showAppAlert({ type = 'info', title = '', message = '' }) {
  if (!message) return;
  window.dispatchEvent(
    new CustomEvent('cmms:alert', {
      detail: { type, title, message },
    })
  );
}

export function showErrorAlert(message, title = 'Atención') {
  showAppAlert({ type: 'error', title, message });
}

export function showSuccessAlert(message, title = 'Operación exitosa') {
  showAppAlert({ type: 'success', title, message });
}

export function confirmAppAction({
  title = 'Confirmar acción',
  message = '¿Estás seguro de continuar?',
  confirmLabel = 'Confirmar',
  tone = 'danger', // 'danger' | 'primary'
} = {}) {
  return new Promise((resolve) => {
    window.dispatchEvent(
      new CustomEvent('cmms:confirm', {
        detail: { title, message, confirmLabel, tone, resolve },
      })
    );
  });
}
