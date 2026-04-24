export default function PrivacyPage() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-12">
      <h1 className="text-3xl font-bold text-gray-900 mb-2">Privacy Policy</h1>
      <p className="text-gray-500 text-sm mb-8">Last updated: April 18, 2026</p>

      <section className="space-y-6 text-gray-700 text-sm leading-relaxed">
        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">1. Introduction</h2>
          <p>KazeSend ("we", "our", "us") operates a WhatsApp Business messaging platform. This Privacy Policy explains how we collect, use, and protect information when you use our services.</p>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">2. Information We Collect</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>Account information: name, email address, and password</li>
            <li>WhatsApp contact data: phone numbers, message content, and conversation history</li>
            <li>Usage data: log files, IP addresses, and browser type</li>
          </ul>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">3. How We Use Information</h2>
          <ul className="list-disc pl-5 space-y-1">
            <li>To provide and improve our messaging services</li>
            <li>To send WhatsApp messages on behalf of our users</li>
            <li>To comply with legal obligations</li>
          </ul>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">4. WhatsApp Data</h2>
          <p>We integrate with WhatsApp via Meta's Cloud API. Message data is processed in accordance with Meta's WhatsApp Business Policy and applicable data protection laws.</p>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">5. Data Security</h2>
          <p>We implement industry-standard security measures including encryption in transit (HTTPS/TLS) and at rest to protect your data.</p>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">6. Data Retention</h2>
          <p>We retain your data for as long as your account is active or as needed to provide services. You may request deletion of your data at any time.</p>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-2">7. Contact Us</h2>
          <p>For privacy-related questions, contact us at: <a href="mailto:privacy@kazesend.com" className="text-emerald-600 hover:underline">privacy@kazesend.com</a></p>
        </div>
      </section>
    </div>
  );
}
