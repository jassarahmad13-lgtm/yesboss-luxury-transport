import { registerPlugin } from "@capacitor/core";

const BackgroundGeolocation = registerPlugin("BackgroundGeolocation");

if (typeof window !== "undefined") {
  window.YESBOSSBackgroundGeolocation = BackgroundGeolocation;
}
