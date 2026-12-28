import SiteLayout from "./(site)/layout";
import NotFound from "./(site)/not-found";

/** Written to 404.html, which Cloudflare Pages serves for any unknown address. */
export default function RootNotFound() {
  return (
    <SiteLayout>
      <NotFound />
    </SiteLayout>
  );
}
