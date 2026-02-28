// import React, { useState } from "react";
// import axios from "axios";
// import forge from "node-forge";

// function SignAndUpload() {
//   const [file, setFile] = useState(null);
//   const [privateKeyFile, setPrivateKeyFile] = useState(null);
//   const [privateKeyText, setPrivateKeyText] = useState("");
//   const [response, setResponse] = useState("");

//   // Load private key PEM from file
//   const handlePrivateKeyChange = (e) => {
//     const file = e.target.files[0];
//     setPrivateKeyFile(file);
//     const reader = new FileReader();
//     reader.onload = (event) => setPrivateKeyText(event.target.result);
//     reader.readAsText(file);
//   };

//   const handleFileChange = (e) => setFile(e.target.files[0]);

//   const handleSubmit = async (e) => {
//     e.preventDefault();
//     setResponse("");
//     const certificate = localStorage.getItem("certificate");
//     if (!file || !privateKeyText || !certificate) {
//       setResponse(
//         "Document, private key file, and (logged-in) certificate are required!"
//       );
//       return;
//     }

//     // 1. Read file as binary string
//     const reader = new FileReader();
//     reader.onload = async (event) => {
//       const fileBytes = event.target.result;
//       // 2. Hash the file with SHA256 (fix here!)
//       const md = forge.md.sha256.create();
//       md.update(forge.util.createBuffer(fileBytes).getBytes());

//       // 3. Load private key from PEM and sign the hash
//       let privateKeyObj;
//       try {
//         privateKeyObj = forge.pki.privateKeyFromPem(privateKeyText);
//       } catch {
//         setResponse("Invalid private key format.");
//         return;
//       }
//       const signature = forge.util.encode64(privateKeyObj.sign(md));

//       // 4. Upload file, signature, and certificate to backend
//       const formData = new FormData();
//       formData.append("file", file);
//       formData.append("signature", signature);
//       formData.append("certificate", certificate);

//       // Pass JWT for authentication (if needed in future)
//       const token = localStorage.getItem("token");

//       try {
//         const res = await axios.post(
//           "http://localhost:5000/api/documents/upload-signed",
//           formData,
//           token
//             ? { headers: { Authorization: `Bearer ${token}` } }
//             : undefined
//         );
//         setResponse(JSON.stringify(res.data, null, 2));
//       } catch (err) {
//         setResponse(err.response?.data?.msg || "Upload failed");
//       }
//     };
//     reader.readAsArrayBuffer(file);
//   };

//   return (
//     <div>
//       <h2>Sign & Upload Document</h2>
//       <form onSubmit={handleSubmit}>
//         <label>
//           Private Key File:<br />
//           <input
//             type="file"
//             accept=".pem"
//             onChange={handlePrivateKeyChange}
//             required
//           />
//         </label>
//         <br />
//         <label>
//           Select File to Sign:<br />
//           <input type="file" onChange={handleFileChange} required />
//         </label>
//         <br />
//         <button type="submit">Sign & Upload</button>
//       </form>
//       <pre style={{ whiteSpace: "pre-wrap", background: "#eee", padding: "1em" }}>
//         {response}
//       </pre>
//     </div>
//   );
// }

// export default SignAndUpload;


// src/pages/SignAndUpload.js
import React, { useState, useEffect } from "react";
import forge from "node-forge";

export default function SignAndUpload() {
  const [file, setFile] = useState(null);
  const [privateKeyText, setPrivateKeyText] = useState("");
  const [response, setResponse] = useState("");
  const [userDocs, setUserDocs] = useState([]);

  // Fetch user documents
  useEffect(() => {
    const fetchDocs = async () => {
      const user = localStorage.getItem("name") || localStorage.getItem("username") || localStorage.getItem("email");
      if (!user) return;
      const res = await fetch(`http://localhost:5000/api/documents/user-documents?uploadedBy=${encodeURIComponent(user)}`);
      if (res.ok) {
        const docs = await res.json();
        setUserDocs(docs);
      }
    };
    fetchDocs();
  }, []);

  const handleKeyChange = (e) => {
    const reader = new FileReader();
    reader.onload = (ev) => setPrivateKeyText(ev.target.result);
    reader.readAsText(e.target.files[0]);
  };

  const handleFileChange = (e) => setFile(e.target.files[0]);

  const handleSubmit = (e) => {
    e.preventDefault();
    setResponse("");
    const cert = localStorage.getItem("certificate");
    if (!file || !privateKeyText || !cert) {
      setResponse("You must login first to get your certificate.");
      return;
    }

    const reader = new FileReader();
    reader.onload = async (ev) => {
      // ev.target.result is now a binary string
      const binary = ev.target.result;

      // SHA-256 hash in binary mode
      const md = forge.md.sha256.create();
      md.update(binary, "binary");

      // Load & sign
      let privateKeyObj;
      try {
        privateKeyObj = forge.pki.privateKeyFromPem(privateKeyText);
      } catch {
        setResponse("Invalid private key format.");
        return;
      }
      const signature = forge.util.encode64(privateKeyObj.sign(md));

      // Construct form
      const form = new FormData();
      form.append("file", file);
      form.append("signature", signature);
      form.append("certificate", cert);

      try {
        const res = await fetch(
          "http://localhost:5000/api/documents/upload-signed",
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token")}`,
            },
            body: form,
          }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.msg || "Upload failed");
        setResponse(JSON.stringify(data, null, 2));
        // Refresh user docs after upload
        const user = localStorage.getItem("name") || localStorage.getItem("username") || localStorage.getItem("email");
        if (user) {
          const docsRes = await fetch(`http://localhost:5000/api/documents/user-documents?uploadedBy=${encodeURIComponent(user)}`);
          if (docsRes.ok) {
            const docs = await docsRes.json();
            setUserDocs(docs);
          }
        }
      } catch (err) {
        setResponse(err.message);
      }
    };

    // Read as BINARY STRING instead of ArrayBuffer
    reader.readAsBinaryString(file);
  };

  return (
    <div className="page-center">
      <div className="container">
        <h2>Sign & Upload Document</h2>
        {/* User's uploaded files */}
        {userDocs.length > 0 && (
          <div style={{ marginBottom: "2em" }}>
            <h3>Your Uploaded Files</h3>
            <table className="user-docs-table">
              <thead>
                <tr>
                  <th>Filename</th>
                  <th>Uploaded At</th>
                </tr>
              </thead>
              <tbody>
                {userDocs.map(doc => (
                  <tr key={doc._id}>
                    <td>{doc.filename}</td>
                    <td>{new Date(doc.signedAt).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Private Key File:</label>
            <input type="file" accept=".pem" onChange={handleKeyChange} />
          </div>
          <div className="form-group">
            <label>Select File to Sign:</label>
            <input type="file" onChange={handleFileChange} />
          </div>
          <button type="submit" className="btn btn-primary">
            Sign & Upload
          </button>
        </form>
        {response && <pre className="response-box">{response}</pre>}
      </div>
    </div>
  );
}
