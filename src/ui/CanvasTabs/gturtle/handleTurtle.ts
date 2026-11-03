import {
  TurtlePixiHandler,
  type TurtleCommandListItem,
} from "@tigerpython/turtle-renderer";
import { tabStore } from "../tabStore";

/**
 * Forwards the batch of `{name, args}` commands sent by the Python turtle bridge (see
 * `src/python/turtle/turtle.py`'s `_add_action`/`_return_action`/`_dispatch_return_action`)
 * straight to `TurtlePixiHandler.callList()` — Python already builds each entry to match
 * `TurtleCommandListItem`, so no translation happens here.
 */
export async function handleTurtle(params: unknown) {
  let tab = await tabStore().getTabByType("turtle");
  const turtlePixiHandler = tab.handler as TurtlePixiHandler;
  let promptObj = params as Object;
  if ("data" in promptObj) {
    const commands = promptObj["data"] as TurtleCommandListItem[];
    const results = await turtlePixiHandler.callList(commands);
    return results[results.length - 1];
  }
}
