import { SplashScreen } from '@capacitor/splash-screen';
import { Camera } from '@capacitor/camera';

window.customElements.define(
  'capacitor-welcome',
  class extends HTMLElement {
    constructor() {
      super();

      SplashScreen.hide();
      const root = this.attachShadow({ mode: 'open' });

      root.innerHTML = `
    <style>
      :host {
        display: block;
        width: 100%;
      }
      .card {
        padding: 24px;
        background: #ffffff;
        border-radius: 24px;
        box-shadow: 0 24px 52px rgba(0, 0, 0, 0.08);
      }
      h1 {
        margin: 0 0 12px;
        font-size: 2rem;
        color: #0a7a3d;
      }
      p {
        margin: 0 0 18px;
        color: #2d3c2f;
        line-height: 1.65;
      }
      .button {
        display: inline-block;
        padding: 12px 18px;
        background-color: #0a7a3d;
        color: #fff;
        border: 0;
        border-radius: 999px;
        text-decoration: none;
        cursor: pointer;
        font-size: 0.95rem;
      }
      img {
        width: 100%;
        border-radius: 16px;
        margin-top: 18px;
      }
    </style>
    <div class="card">
      <h1>Simsoccer</h1>
      <p>Welcome to your new simsoccer Capacitor app. Use this starter shell to build an app that feels at home on web, mobile, and desktop.</p>
      <p>Capture a photo with the camera plugin or replace this card with your own soccer UI.</p>
      <button class="button" id="take-photo">Take Photo</button>
      <img id="image" alt="Captured preview" />
    </div>
    `;
    }

    connectedCallback() {
      const self = this;

      self.shadowRoot.querySelector('#take-photo').addEventListener('click', async () => {
        try {
          const photo = await Camera.getPhoto({
            resultType: 'uri',
          });

          const image = self.shadowRoot.querySelector('#image');
          if (image && photo.webPath) {
            image.src = photo.webPath;
          }
        } catch (e) {
          console.warn('User cancelled', e);
        }
      });
    }
  },
);
