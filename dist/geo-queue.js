// One opt-in, account-scoped queue entry per village. A server-issued receipt
// is required before removal; retries always reuse the original ticket UUID.
export async function queueEntry(key, operation, payload) {
  const db=await new Promise((resolve,reject)=>{
    const request=indexedDB.open("gramsakhi-private-reports",1);
    request.onupgradeneeded=()=>request.result.createObjectStore("pending");
    request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
  });
  try {
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction("pending",operation==="get"?"readonly":"readwrite");
      const store=tx.objectStore("pending");
      const request=operation==="get"?store.get(key):operation==="delete"?store.delete(key):store.add(payload,key);
      tx.oncomplete=()=>resolve(request.result);
      tx.onabort=()=>reject(tx.error);tx.onerror=()=>reject(tx.error);
    });
  } finally { db.close(); }
}
