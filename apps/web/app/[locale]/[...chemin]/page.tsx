import { notFound } from "next/navigation";

/** Any unknown address inside a language shows the site's own 404 page, with its menu and useful links. */
export default function UnknownPage(): never {
  notFound();
}
