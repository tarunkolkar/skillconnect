const form = document.querySelector('#siteForm');
const input = document.querySelector('#siteUrl');
const errorMessage = document.querySelector('#errorMessage');

window.skillConnectDesktop.currentSiteUrl().then(siteUrl => {
  if (siteUrl) input.value = siteUrl;
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  errorMessage.hidden = true;

  try {
    await window.skillConnectDesktop.saveSiteUrl(input.value);
  } catch (error) {
    errorMessage.textContent = error.message;
    errorMessage.hidden = false;
  }
});
