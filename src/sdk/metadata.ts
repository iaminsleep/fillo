import { repository as packageRepository } from "../../package.json";
import { FILLO_VERSION } from "./version";

const repository = (import.meta.env.VITE_REPOSITORY_URL?.trim() || packageRepository.url).replace(/\/+$/, "");

export const FILLO_METADATA = {
  product: "Fillo",
  website: repository,
  sdkVersion: FILLO_VERSION,
};

export function useMetadata() {
  return FILLO_METADATA;
}
