import './prologue.css';

export const openingLetter = {
  title: 'For Nyx, the last courier',
  text: 'Morning missed its rounds. Carry this borrowed minute to the vault on the ninth floor so the sun can rise.',
  clock: 'The lantern rests in safe rooms. Reading and planning cost no time.',
};

export function showPrologue(onAccept?: () => void): void {
  if (document.querySelector('.bored-prologue[open]')) return;

  const dialog = document.createElement('dialog');
  dialog.className = 'bored-prologue';
  dialog.setAttribute('aria-labelledby', 'bored-prologue-title');
  dialog.innerHTML = `
    <div class="bored-prologue__scene" aria-hidden="true"></div>
    <article class="bored-prologue__letter">
      <h2 id="bored-prologue-title">${openingLetter.title}</h2>
      <p>${openingLetter.text}</p>
      <p>${openingLetter.clock}</p>
      <button type="button" class="bored-prologue__accept" autofocus>
        <span class="bored-prologue__seal" aria-hidden="true">✦</span>
        <span>${onAccept ? 'Take the letter' : 'Put the letter back'}</span>
      </button>
    </article>
  `;

  dialog.addEventListener('keydown', (event) => event.stopPropagation());
  dialog.addEventListener('keyup', (event) => event.stopPropagation());
  dialog.addEventListener('close', () => dialog.remove(), { once: true });
  dialog.querySelector('button')?.addEventListener(
    'click',
    () => {
      dialog.close();
      onAccept?.();
    },
    { once: true }
  );

  document.body.append(dialog);
  dialog.showModal();
}
