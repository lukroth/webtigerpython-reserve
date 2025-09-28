import Fuse, { FuseResult } from "fuse.js";
import { computed, type ComputedRef, ref } from "vue";
import router, { loadDocs } from "./TutorialRouter";

/**
 * Fuse options for manual search
 */
const fuseOptions = {
  includeScore: true,
  keys: ["title", "library", "description"],
};

/**
 * Fuse Options for searching only best element
 */
const fuseOptionsHover = {
  includeScore: true,
  useExtendedSearch: true,
  keys: ["path"],
};

type customFuseItem = {
  title: string;
  library: string;
  path: string;
  description: string;
  description_detailed: string;
  code_snippet: string;
};

/**
 * List searchable by Fuse.js
 */
let cleanItems: customFuseItem[] = [];

/**
 * function to (re)load list searchable by Fuse.js
 */
export function loadCleanItems(): void {
  let items = router.getRoutes();
  for (let index = 0; index < items.length; index++) {
    if (
      items[index].props.default &&
      (items[index].props.default as Record<string, Object>).tutorialContent
    ) {
      let contentObj = (items[index].props.default as Record<string, Object>)
        .tutorialContent as Record<string, string>[];
      contentObj.forEach((item: Record<string, string>) => {
        let currContent = item;
        let pathArr = items[index].path.split("/");
        let library = pathArr[pathArr.length - 1];
        cleanItems.push({
          title: item.title,
          library,
          path: items[index].path + "#" + item.title,
          description: currContent.description,
          description_detailed: currContent.description_detailed,
          code_snippet: currContent.code_snippet,
        });
      });
    }
  }
}

/**
 * Reference to the search input field in the Tutorials
 */
export const searchInput = ref("");
/**
 * Returns a list used for manual search by the user within Tutorials
 */
export const getItemsManualSearch: ComputedRef<FuseResult<customFuseItem>[]> =
  computed(() => {
    if (cleanItems.length == 0) {
      loadCleanItems();
    }
    let fuse = new Fuse(cleanItems, fuseOptions);
    return fuse.search(searchInput.value);
  });

/**
 * Search Tutorials for best fitting Function. Check all imported libraries and return the best match.
 * @param functionName The name of the function
 * @param libraries List of all imported libraries
 * @returns best fitting element in the tutorials
 */
export async function searchFunction(
  functionName: string,
  libraries: Array<string> = [],
): Promise<FuseResult<customFuseItem> | undefined> {
  await loadDocs();
  if (cleanItems.length == 0) {
    loadCleanItems();
  }
  let fuse = new Fuse(cleanItems, fuseOptionsHover);
  let bestSearchEl;
  if (libraries.length == 0) {
    bestSearchEl = fuse.search(functionName)[0];
  } else {
    let searches: Array<FuseResult<customFuseItem>> = [];
    libraries.forEach((library) => {
      // constructing the path of the function
      let searchString = "'/" + library + "#" + functionName + "(";
      let search = fuse.search(searchString);
      if (search.length > 0) {
        searches.push(...search);
      }
    });
    if (searches.length > 0) {
      bestSearchEl = searches.reduce((prev, current) => {
        if (prev && current) {
          return prev.score! < current.score! ? prev : current;
        } else {
          return prev || current;
        }
      });
    }
  }
  return bestSearchEl;
}
