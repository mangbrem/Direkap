import { collection, doc, getDoc, setDoc, updateDoc, deleteDoc, getDocs, query, where, limit, orderBy, writeBatch, Firestore, addDoc } from 'firebase/firestore';

export const createAdminDbMock = (db: Firestore) => {
  return {
    collection: (path: string) => {
      const coll = collection(db, path);
      class QueryChain {
        private q: any = coll;
        where(field: string, op: any, val: any) {
          this.q = query(this.q, where(field, op, val));
          return this;
        }
        orderBy(field: string, direction: any = 'asc') {
          this.q = query(this.q, orderBy(field, direction));
          return this;
        }
        limit(n: number) {
          this.q = query(this.q, limit(n));
          return this;
        }
        async get() {
          const snap = await getDocs(this.q);
          return {
            empty: snap.empty,
            docs: snap.docs.map(d => ({
              id: d.id,
              data: () => d.data(),
              exists: d.exists()
            }))
          };
        }
      }
      return {
        doc: (id?: string) => {
          const docRef = id ? doc(db, path, id) : doc(collection(db, path));
          return {
            id: docRef.id,
            path: docRef.path || (path + '/' + docRef.id),
            get: async () => {
              const snap = await getDoc(docRef);
              return { 
                id: snap.id, 
                exists: snap.exists(), 
                data: () => snap.data() 
              };
            },
            set: async (data: any, options?: any) => setDoc(docRef, data, options),
            update: async (data: any) => updateDoc(docRef, data),
            delete: async () => deleteDoc(docRef)
          };
        },
        where: (field: string, op: any, val: any) => new QueryChain().where(field, op, val),
        orderBy: (field: string, dir: any) => new QueryChain().orderBy(field, dir),
        limit: (n: number) => new QueryChain().limit(n),
        add: async (data: any) => {
          const docRef = await addDoc(coll, data);
          return { id: docRef.id, path: docRef.path || (path + '/' + docRef.id) };
        },
        async get() {
            const snap = await getDocs(coll);
            return {
              empty: snap.empty,
              docs: snap.docs.map(d => ({
                id: d.id,
                data: () => d.data(),
                exists: d.exists()
              }))
            };
        }
      };
    },
    batch: () => {
        const b = writeBatch(db);
        const batchObj = {
            set: (ref: any, data: any, options: any) => {
                b.set(doc(db, ref.path), data, options);
                return batchObj;
            },
            update: (ref: any, data: any) => {
                b.update(doc(db, ref.path), data);
                return batchObj;
            },
            delete: (ref: any) => {
                b.delete(doc(db, ref.path));
                return batchObj;
            },
            commit: async () => b.commit()
        };
        return batchObj;
    }
  };
};
