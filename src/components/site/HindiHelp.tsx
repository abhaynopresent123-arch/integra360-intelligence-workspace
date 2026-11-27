import {Link} from "@tanstack/react-router";
export function HindiHelp(){
 return <section className="mx-auto max-w-6xl px-5 py-6" aria-labelledby="hindi-help">
  <details className="rounded-xl border border-border bg-card p-5" lang="hi">
   <summary id="hindi-help" className="cursor-pointer font-semibold">हिन्दी में मदद (Hindi help)</summary>
   <p className="mt-3 text-sm">निर्माण कार्य, मजदूर, टेंडर, हिसाब-किताब, समझौते या प्रशिक्षण के लिए मदद चाहिए? अपनी जरूरत, काम की जगह और समय हमें बताएं।</p>
   <p className="mt-2 text-sm">पूछताछ करने और मुफ्त कैलकुलेटर इस्तेमाल करने के लिए रजिस्ट्रेशन या भुगतान की जरूरत नहीं है। पूछताछ भेजने से काम या कीमत तय नहीं होती।</p>
   <p className="mt-2 text-sm">अभी वेबसाइट के मुख्य पेज और फॉर्म अंग्रेज़ी में हैं। आप पूछताछ में हिन्दी में अपनी बात लिख सकते हैं। सार्वजनिक AI चैट अभी चालू नहीं है।</p>
   <div className="mt-4 flex flex-wrap gap-4 text-sm"><Link className="text-primary underline" to="/contact">अपनी जरूरत बताएं</Link><a className="text-primary underline" href="/#free-tools">मुफ्त कैलकुलेटर</a><a className="text-primary underline" href="tel:+918210650120">फोन करें: +91 8210650120</a></div>
  </details>
 </section>;
}
