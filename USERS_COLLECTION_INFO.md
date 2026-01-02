# 📚 Users Collection - Information

## ✅ Answer: Collection Automatically Create होगी!

**हाँ, यह बिल्कुल normal है!**

### 🔍 Current Status:
- Firestore में अभी "users" collection नहीं दिख रही
- यह इसलिए क्योंकि अभी तक कोई user register नहीं हुआ है

### ✅ Auto-Creation:
जब कोई user register करेगा (email/password या Google Sign-in से):
- **"users" collection automatically create हो जाएगी**
- User का document उसमें add हो जाएगा
- आपको Firebase Console में collection दिखने लगेगी

### 📋 Collection Structure:
जब user register होगा, document में ये fields होंगे:
```javascript
{
  role: "user",
  email: "user@example.com",
  displayName: "User Name",  // Google Sign-in से
  createdAt: Timestamp
}
```

### 🔧 Manual Creation (Optional):
अगर आप manually collection देखना चाहते हैं:

1. **Firebase Console में जाएं:**
   - Firestore Database section
   - "Start collection" button click करें

2. **Collection ID:** `users`

3. **Document ID:** Auto-generate करें

4. **Fields:** Empty रख सकते हैं (test के लिए)

**लेकिन यह जरूरी नहीं है!** Collection automatically बनेगी जब user register करेगा।

---

## ✅ Test करें:

1. Go to: `http://localhost:5000/user/register.html`
2. एक test user register करें
3. Firebase Console में refresh करें
4. **"users" collection दिख जाएगी!** ✅

---

## 📊 Current Collections:
- ✅ `admins` - Admin users
- ✅ `workers` - Worker users  
- ✅ `jobs` - Job postings
- ✅ `sosAlerts` - Emergency alerts
- ✅ `supportChats` - Support messages
- ⏳ `users` - Will appear automatically when first user registers

---

## 💡 Important Note:
Firestore में collections **automatically create** होती हैं जब पहला document add होता है। Empty collections manually बनाने की जरूरत नहीं है।

