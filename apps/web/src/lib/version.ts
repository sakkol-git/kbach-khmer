import libraryPackage from "kbach-khmer/package.json";
import releaseManifest from "kbach-khmer/release-manifest.json";

/** Version of the workspace library the site was built with. */
export const LIBRARY_VERSION: string = libraryPackage.version;

/** True while the library is unreleased (0.0.0 is the workspace placeholder). */
export const IS_PRE_RELEASE = LIBRARY_VERSION.startsWith("0.");

export interface ReleasedAsset {
  readonly id: string;
  readonly revision: string;
  /** The first package version with this revision. */
  readonly since: string;
  readonly importPath: string;
  readonly exportName: string;
}

/** Catalog assets the library contains, from its release manifest. */
export const RELEASED_ASSETS: readonly ReleasedAsset[] = releaseManifest.assets;
