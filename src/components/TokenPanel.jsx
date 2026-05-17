import { useEffect, useRef, useState } from "react";
import { jsPDF } from "jspdf";
import "./TokenPanel.css";
import bg from "../assets/images/bg.png";
import { apiRequest } from "../lib/api";
import { buildQueueNotification, playVoiceAnnouncement } from "../lib/queueNotifications";
import { getSocket } from "../lib/socket";
import { clearStoredToken, getStoredTokenData, getStoredTokenNumber, setStoredToken } from "../lib/tokenStorage";

function printToken(token) {
  const printWindow = window.open("", "_blank", "width=420,height=640");

  if (!printWindow) {
    return;
  }

  printWindow.document.write(`
    <html>
      <head><title>${token.tokenNumber}</title></head>
      <body style="font-family: Arial, sans-serif; padding: 24px;">
        <h2>Bank Queue Management System</h2>
        <p><strong>Token Number:</strong> ${token.tokenNumber}</p>
        <p><strong>Customer Name:</strong> ${token.customerName}</p>
        <p><strong>Service Type:</strong> ${token.serviceLabel}</p>
        <p><strong>Counter Name:</strong> ${token.counterName}</p>
        <p><strong>Date & Time:</strong> ${new Date(token.createdAt).toLocaleString()}</p>
      </body>
    </html>
  `);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
}

function downloadTokenPdf(token) {
  const pdf = new jsPDF();
  pdf.setFontSize(16);
  pdf.text("Bank Queue Management System", 20, 20);
  pdf.setFontSize(12);
  pdf.text(`Token Number: ${token.tokenNumber}`, 20, 35);
  pdf.text(`Customer Name: ${token.customerName}`, 20, 45);
  pdf.text(`Service Type: ${token.serviceLabel}`, 20, 55);
  pdf.text(`Counter Name: ${token.counterName}`, 20, 65);
  pdf.text(`Date & Time: ${new Date(token.createdAt).toLocaleString()}`, 20, 75);
  pdf.save(`token_${token.tokenNumber}.pdf`);
}

export default function TokenPanel() {
  const [name, setName] = useState("");
  const [service, setService] = useState("");
  const [token, setToken] = useState(getStoredTokenData());
  const [loading, setLoading] = useState(false);
  const [authUser, setAuthUser] = useState(null);
  const previousSnapshotRef = useRef(null);

  useEffect(() => {
    apiRequest("/auth/me")
      .then((data) => setAuthUser(data.user))
      .catch(() => setAuthUser(null));
  }, []);

  useEffect(() => {
    const socket = getSocket();

    const handleDirectTokenEvent = (payload) => {
      if (payload?.token?.tokenNumber === getStoredTokenNumber() && payload?.message) {
        alert(payload.message);
        playVoiceAnnouncement(payload.message);
      }
    };

    const handleQueueUpdated = (snapshot) => {
      const nextMessage = buildQueueNotification(previousSnapshotRef.current, snapshot, getStoredTokenNumber());
      if (nextMessage) {
        alert(nextMessage);
      }

      const tokenNumber = getStoredTokenNumber();
      if (tokenNumber) {
        const updatedToken = [
          ...(snapshot.currentServing ? [snapshot.currentServing] : []),
          ...(snapshot.currentServingList || []),
          ...(snapshot.priorityQueue || []),
          ...(snapshot.normalQueue || []),
          ...(snapshot.servedHistory || []),
        ].find((item) => item.tokenNumber === tokenNumber);

        if (updatedToken) {
          setToken(updatedToken);
          setStoredToken(updatedToken);
        }
      }

      previousSnapshotRef.current = snapshot;
    };

    socket.on("token_called", handleDirectTokenEvent);
    socket.on("token_updated", handleDirectTokenEvent);
    socket.on("queue_updated", handleQueueUpdated);

    return () => {
      socket.off("token_called", handleDirectTokenEvent);
      socket.off("token_updated", handleDirectTokenEvent);
      socket.off("queue_updated", handleQueueUpdated);
    };
  }, []);

  const generateToken = async () => {
    if (loading) {
      return;
    }

    if (token && token.status !== "completed") {
      alert("You already have an active token");
      return;
    }

    if (!name || !service) {
      alert("Please fill all fields");
      return;
    }

    setLoading(true);

    try {
      const data = await apiRequest("/queue/add", {
        method: "POST",
        body: JSON.stringify({
          customerName: name,
          serviceType: service,
          customerId: authUser?._id || null,
        }),
      });

      setToken(data.token);
      setStoredToken(data.token);
      setName("");
      setService("");
    } catch (error) {
      alert(error.message);
    } finally {
      setLoading(false);
    }
  };

  const cancelToken = async () => {
    if (!token) {
      return;
    }

    try {
      await apiRequest(`/queue/token/${token.tokenNumber}`, {
        method: "DELETE",
      });

      clearStoredToken();
      setToken(null);
      alert("Token Cancelled Successfully");
    } catch (error) {
      alert(error.message || "Error cancelling token");
    }
  };

  return (
    <div className="token-page" style={{ backgroundImage: `url(${bg})` }}>
      <div className="overlay"></div>

      <div className="token-wrapper">
        <div className="token-container">
          <div className="token-form">
            <h2>Book Your Token</h2>

            <div className="form-group">
              <label>Name</label>
              <input type="text" value={name} onChange={(event) => setName(event.target.value)} />
            </div>

            <div className="form-group">
              <label>Service</label>
              <select value={service} onChange={(event) => setService(event.target.value)}>
                <option value="">Select Service</option>
                <option value="deposit">Deposit</option>
                <option value="loan">Loan</option>
                <option value="account">Account</option>
                <option value="inquiry">Inquiry</option>
                <option value="withdrawal">Withdrawal</option>
                <option value="fd">Fixed Deposit (FD)</option>
                <option value="cheque">Cheque</option>
                <option value="dd">Demand Draft (DD)</option>
                <option value="kyc">KYC Update</option>
                <option value="netbanking">Net Banking</option>
              </select>
            </div>

            <button className="btn primary" onClick={generateToken} disabled={loading}>
              {loading ? "Generating..." : "Generate Token"}
            </button>
          </div>
        </div>

        {token && (
          <div className="token-display">
            <h3>Your Token</h3>
            <h1>{token.tokenNumber}</h1>

            <p><strong>Name:</strong> {token.customerName}</p>
            <p><strong>Service:</strong> {token.serviceLabel}</p>
            <p><strong>Counter:</strong> {token.counterName}</p>
            <p><strong>Status:</strong> {token.status}</p>

            <button className="btn secondary" onClick={() => printToken(token)}>
              Print Token
            </button>

            <button className="btn secondary" onClick={() => downloadTokenPdf(token)}>
              Download Token
            </button>

            <button className="btn second" onClick={cancelToken}>
              Cancel Token
            </button>
          </div>
        )}
      </div>
    </div>
  );
}