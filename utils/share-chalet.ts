import { Platform, Share } from "react-native";

/**
 * Opens the system share sheet with the chalet's page on sununo.app: the app
 * opens it for anyone who has it installed (universal / app links), and
 * everyone else gets the web page with a proper WhatsApp preview. The id alone
 * is enough — the site redirects it to the chalet's readable address.
 */
export async function shareChalet(chaletId: string, chaletName: string, isRTL: boolean) {
  const url = `https://sununo.app/${isRTL ? "ar" : "en"}/chalets/${chaletId}`;
  const message = isRTL ? `${chaletName} على سنونو` : `${chaletName} on Sununo`;
  try {
    // Android shares `message` only, so the link has to ride inside it.
    await Share.share(
      Platform.OS === "ios" ? { message, url } : { message: `${message}\n${url}` },
    );
  } catch {
    // Dismissing the sheet is not an error worth surfacing.
  }
}
