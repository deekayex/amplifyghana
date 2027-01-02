import { database } from "@/firebase/firebase";
import { collection, deleteDoc, doc, getDocs } from "firebase/firestore";

const EASTER_EGG_MESSAGE = "gods of death love apples";

// Firestore's `==`/`!=` need an exact match, which silently misses any doc
// whose text has different casing, stray whitespace, or stray apostrophes
// (e.g. "God's of death love apples") - normalize before comparing instead
// of filtering server-side.
const isEasterEgg = (text) =>
  typeof text === "string" &&
  text.trim().toLowerCase().replace(/['’]/g, "") === EASTER_EGG_MESSAGE;

export const fetchMessages = async () => {
  try {
    const messagesCollection = collection(database, "messages");
    const messagesSnapshot = await getDocs(messagesCollection);

    return messagesSnapshot.docs
      .map((doc) => ({ id: doc.id, ...doc.data() }))
      .filter((message) => !isEasterEgg(message.message));
  } catch (error) {
    console.error("Error fetching messages:", error);
    return [];
  }
};

// The easter-egg doc is excluded from fetchMessages above, so it's never
// reachable through the normal message list to delete one-by-one.
export const deleteEasterEggMessages = async () => {
  const messagesCollection = collection(database, "messages");
  const snapshot = await getDocs(messagesCollection);
  const matches = snapshot.docs.filter((d) => isEasterEgg(d.data().message));
  await Promise.all(matches.map((d) => deleteDoc(doc(database, "messages", d.id))));
  return matches.length;
};
