import libraryPackage from "kbach-khmer/package.json";

/** Version of the workspace library the site was built with. */
export const LIBRARY_VERSION: string = libraryPackage.version;

/** True while the library is unreleased (0.0.0 is the workspace placeholder). */
export const IS_PRE_RELEASE = LIBRARY_VERSION.startsWith("0.");
