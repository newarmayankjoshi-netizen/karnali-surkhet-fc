/* lang.js: English / Nepali toggle for Surkhet Karnali FC */
(() => {
  const NAV_DELAY_MS = 10;
  const PAUSED_PAGES = new Set(["kits.html", "members.html", "academy.html"]);
  const NE = {
    // Navigation and common
    "Home":"गृहपृष्ठ","Club":"क्लब","Matches":"खेलहरू","Kits":"जर्सी","Membership":"सदस्यता",
    "Academy":"एकेडेमी","News":"समाचार","Contact":"सम्पर्क","Partners":"साझेदार",
    // News
    "Club news":"क्लब समाचार","Latest":"ताजा","news.":"समाचार।","Announcements, signings and updates from Surkhet Karnali FC.":"सुर्खेत कर्णाली एफसीका घोषणा, खेलाडी अनुबन्ध र अद्यावधिकहरू।",
    "Filter by category":"वर्गअनुसार छान्नुहोस्","All":"सबै","Club announcements":"क्लब घोषणा","Players":"खेलाडी","Coaching staff":"प्रशिक्षक टोली",
    "Read article":"पूरा पढ्नुहोस्","No articles in this category yet.":"यस वर्गमा अहिलेसम्म कुनै लेख छैन।","← All news":"← सबै समाचार","Share this article":"यो लेख सेयर गर्नुहोस्","Owners":"संचालकहरू",
    "Join the Leopards ↗":"लेपर्ड परिवारमा सामेल हुनुहोस् ↗","MENU ☰":"मेनु ☰","CLOSE ×":"बन्द ×",
    "SURKHET KARNALI FC":"सुर्खेत कर्णाली एफसी","Surkhet Karnali FC":"सुर्खेत कर्णाली एफसी",
    "THE SNOW LEOPARDS":"स्नो लेपर्ड्स","The Snow Leopards":"स्नो लेपर्ड्स",
    // Footer
    "Karnali ko shaan. Surkhet ko pahichaan.":"कर्णालीको शान। सुर्खेतको पहिचान।",
    "From Karnali to the world.":"कर्णालीदेखि विश्वसम्म।",
    "Explore the club":"क्लब चिनौँ","Our club":"हाम्रो क्लब","Match centre":"खेल केन्द्र",
    "Our story":"हाम्रो कथा","Latest news":"ताजा समाचार","Our owners":"हाम्रा संचालकहरू","Get involved":"सहभागी हुनुहोस्",
    "Official kits":"आधिकारिक जर्सी","Supporter membership":"समर्थक सदस्यता","Partnerships":"साझेदारी",
    "Follow us":"हामीसँग जोडिनुहोस्","Facebook":"फेसबुक","Instagram":"इन्स्टाग्राम","TikTok":"टिकटक",
    "(opens in a new tab)":"(नयाँ ट्याबमा खुल्छ)","Social media":"सामाजिक सञ्जाल",
    "Information":"जानकारी","Privacy":"गोपनीयता","Legal & Terms":"कानुनी र सर्तहरू",
    "Surkhet · Karnali Province · Nepal":"सुर्खेत · कर्णाली प्रदेश · नेपाल",
    "Join the Snow Leopards ↗":"स्नो लेपर्ड परिवारमा सामेल हुनुहोस् ↗",
    // Home
    "One land.":"एउटै माटो।","One roar.":"एउटै गर्जन।",
    "Born from the spirit of Karnali. Driven by the pride of Surkhet. We are the Snow Leopards — a club for our region, our people and every generation that dares to dream bigger.":"कर्णालीको आत्माबाट जन्मिएको। सुर्खेतको गौरवले अघि बढेको। हामी स्नो लेपर्ड्स — हाम्रो क्षेत्र, हाम्रा जनता र ठूलो सपना देख्ने हरेक पुस्ताको क्लब।",
    "Discover the club ↗":"क्लबलाई चिनौँ ↗","Explore the kits":"जर्सीहरू हेर्नुहोस्",
    "Our home":"हाम्रो घर","Surkhet, Nepal":"सुर्खेत, नेपाल","Our identity":"हाम्रो पहिचान",
    "Our spirit":"हाम्रो भावना","One Karnali":"एक कर्णाली",
    "Karnali ko shaan · Surkhet ko pahichaan":"कर्णालीको शान · सुर्खेतको पहिचान",
    "OUR LAND · OUR PRIDE":"हाम्रो माटो · हाम्रो गौरव","FROM KARNALI TO THE WORLD":"कर्णालीदेखि विश्वसम्म",
    "SURKHET STANDS TOGETHER":"सुर्खेत एकजुट छ",
    // Club
    "More than ninety minutes":"नब्बे मिनेटभन्दा बढी","A club with":"एउटा क्लब, जसको","a home.":"आफ्नै घर छ।",
    "Surkhet Karnali FC is built around belonging. The Snow Leopard represents resilience, patience and fearless ambition — values carried by the people and communities of Karnali.":"सुर्खेत कर्णाली एफसी अपनत्वको भावनामा बनेको हो। स्नो लेपर्डले सहनशीलता, धैर्य र निडर महत्त्वाकांक्षालाई प्रतिनिधित्व गर्छ — यी कर्णालीका जनता र समुदायले बोकेका मूल्यहरू हुन्।",
    "Rooted in Karnali":"कर्णालीमा जरा गाडेको",
    "Our badge carries the name of our region. Our ambition is to give its people a team they can call their own.":"हाम्रो प्रतीकले हाम्रो क्षेत्रको नाम बोक्छ। यहाँका जनतालाई आफ्नो भन्न सकिने टोली दिनु हाम्रो लक्ष्य हो।",
    "Surkhet is our home":"सुर्खेत हाम्रो घर",
    "From local grounds to the biggest stages, we represent Surkhet with commitment, humility and pride.":"स्थानीय मैदानदेखि ठूला मञ्चसम्म, हामी प्रतिबद्धता, विनम्रता र गर्वका साथ सुर्खेतको प्रतिनिधित्व गर्छौँ।",
    "Built for generations":"पुस्तौँका लागि निर्माण",
    "A lasting football institution grows through its supporters, young players, families and partners.":"दिगो फुटबल संस्था समर्थक, युवा खेलाडी, परिवार र साझेदारहरूमार्फत हुर्किन्छ।",
    // Matches
    "Next up.":"अब आउँदै।","All together.":"सबै एकसाथ।",
    "Official fixtures, results, kick-off times and venue information will be published here once confirmed by the club.":"आधिकारिक खेल तालिका, नतिजा, खेल सुरु हुने समय र स्थलसम्बन्धी जानकारी क्लबले पुष्टि गरेपछि यहाँ प्रकाशित हुनेछ।",
    "Fixtures":"खेल तालिका","Season calendar":"सिजन पात्रो",
    "Upcoming league and cup fixtures will appear here.":"आगामी लिग र कप खेलहरू यहाँ देखिनेछन्।",
    "Results":"नतिजा","Latest scores":"ताजा स्कोर",
    "Follow the Snow Leopards through every matchday.":"हरेक खेल दिन स्नो लेपर्ड्सलाई पछ्याउनुहोस्।",
    "Matchday":"खेल दिन","Be there":"उपस्थित हुनुहोस्",
    "Venue, ticketing and supporter information will be added when available.":"स्थल, टिकट र समर्थकसम्बन्धी जानकारी उपलब्ध भएपछि थपिनेछ।",
    "Status":"स्थिति",
    "1:00 PM":"दिउँसो १:०० बजे","3:00 PM":"दिउँसो ३:०० बजे","6:00 PM":"साँझ ६:०० बजे","Dharan Bulls FC":"धरान बुल्स एफसी",
    "Lalitpur City FC":"ललितपुर सिटी एफसी","Jhapa FC":"झापा एफसी","Kathmandu Rayzrs FC":"काठमाडौं रेजर्स एफसी","Birgunj Allstars FC":"वीरगन्ज अलस्टार्स एफसी","Butwal Lumbini FC":"बुटवल लुम्बिनी एफसी",
    "Chitwan FC":"चितवन एफसी","Pokhara Thunders FC":"पोखरा थन्डर्स एफसी","Dhangadhi FC":"धनगढी एफसी","First leg fixtures.":"पहिलो चरणका खेलहरू।","Nine matches.":"नौ खेल।",
    "Surkhet Karnali FC's nine matches in the first leg of the Nepal Football League 2027. All kick-off times are in Nepal time.":"नेपाल फुटबल लिग २०२७ को पहिलो चरणमा सुर्खेत कर्णाली एफसीका नौ खेल। सबै खेल नेपाली समयअनुसार सुरु हुनेछन्।","Our matches":"हाम्रा खेलहरू","See all 45 first leg matches":"पहिलो चरणका सबै ४५ खेल हेर्नुहोस्","13 February to 2 March":"फागुन १ देखि १८ गतेसम्म",
    "3 to 19 March":"फागुन १९ देखि चैत ५ गतेसम्म","20 March to 4 April":"चैत ६ देखि २१ गतेसम्म","Dates, times and venues may be changed by the NFL Committee, with notice. The organiser may postpone, move or cancel a match in unavoidable circumstances.":"एनएफएल समितिले सूचना दिएर मिति, समय र स्थान परिवर्तन गर्न सक्छ। अपरिहार्य अवस्थामा आयोजकले खेल स्थगित गर्न, सार्न वा रद्द गर्न सक्छ।","First leg published":"पहिलो चरणको तालिका प्रकाशित","The league starts on 13 February 2027. Stadiums are as listed by the Nepal Football League.":"लिग २०८३ फागुन १ गते सुरु हुन्छ। रंगशालाहरू नेपाल फुटबल लिगले प्रकाशित गरेअनुसार छन्।","Dharan Stadium":"धरान रंगशाला","Mechi Stadium, Bhadrapur":"मेची रंगशाला, भद्रपुर","Dasharath Stadium, Kathmandu":"दशरथ रंगशाला, काठमाडौं","Dhangadhi Stadium":"धनगढी रंगशाला","ANFA Technical Centre, Butwal":"एन्फा टेक्निकल सेन्टर, बुटवल","Karnali Stadium, Surkhet":"कर्णाली रंगशाला, सुर्खेत","Pokhara Stadium":"पोखरा रंगशाला",
    "Home game":"घरेलु खेल","Away game":"अवे खेल","The home team is listed first.":"घरेलु टोलीको नाम पहिले दिइएको छ।",
    "List":"सूची","Calendar":"पात्रो","Add to my calendar":"मेरो पात्रोमा थप्नुहोस्","Saves our nine matches to your phone or computer. Saved matches don't update by themselves, so check this page for changes.":"हाम्रा नौ खेल तपाईंको फोन वा कम्प्युटरमा सुरक्षित हुन्छन्। सुरक्षित गरिएका खेल आफैं अद्यावधिक हुँदैनन्, त्यसैले परिवर्तनका लागि यो पृष्ठ हेर्नुहोस्।",
    "League kick-off":"लिगको सुरुवात","13 February 2027":"२०८३ फागुन १ गते","Days":"दिन","Hours":"घण्टा","Minutes":"मिनेट","Seconds":"सेकेन्ड",
    "The league is under way.":"लिग सुरु भइसकेको छ।",
    "Updates":"अपडेट","Where to check":"कहाँ हेर्ने","Follow this page and our news section for confirmed schedule announcements.":"पुष्टि भएका तालिका सूचनाका लागि यो पृष्ठ र हाम्रो समाचार खण्ड हेर्नुहोस्।",
    "Supporters":"समर्थकहरू","Plan your visit":"तपाईंको भ्रमण योजना बनाउनुहोस्","Ticketing and matchday guidance will be added once each fixture is locked.":"हरेक खेल तय भएपछि टिकट र खेल-दिवस मार्गदर्शन थपिनेछ।",
    // Kits
    "Wear the identity":"पहिचान लगाउनुहोस्","The official":"आधिकारिक","club kits.":"क्लब जर्सी।",
    "The colours of the Snow Leopards. Explore the home and away shirt concepts and the visual identity created for Surkhet Karnali FC.":"स्नो लेपर्ड्सका रङहरू। सुर्खेत कर्णाली एफसीका लागि बनाइएका घरेलु र अवे जर्सीका अवधारणा र दृश्य पहिचान हेर्नुहोस्।",
    "01 · Match collection":"०१ · म्याच कलेक्सन","02 · Match collection":"०२ · म्याच कलेक्सन",
    "Home shirt":"घरेलु जर्सी","Away shirt":"अवे जर्सी",
    "Enquire about the kit ↗":"जर्सीबारे सोधपुछ गर्नुहोस् ↗",
    // Membership
    "The supporters are the club":"समर्थकहरू नै क्लब हुन्","Your colours.":"तपाईंका रङ।","Your club.":"तपाईंको क्लब।",
    "Be part of the Snow Leopards family. A future supporter programme can bring fans closer to the team through member updates, exclusive merchandise, matchday access and community events.":"स्नो लेपर्ड परिवारको हिस्सा बन्नुहोस्। भविष्यको समर्थक कार्यक्रमले सदस्य अपडेट, विशेष सामग्री, खेल दिनको पहुँच र सामुदायिक कार्यक्रममार्फत समर्थकलाई टोलीसँग नजिक ल्याउन सक्छ।",
    "Register your interest ↗":"चासो दर्ता गर्नुहोस् ↗","Supporter identity":"समर्थक पहिचान",
    "Your place in the Snow Leopards family":"स्नो लेपर्ड परिवारमा तपाईंको स्थान",
    "Club updates":"क्लब अपडेट","News, announcements and stories":"समाचार, घोषणा र कथाहरू",
    "Member offers":"सदस्य अफर","Future merchandise and partner benefits":"भविष्यका सामग्री र साझेदार सुविधाहरू",
    "Matchday access":"खेल दिनको पहुँच","Ticketing and events as they launch":"टिकट र कार्यक्रमहरू सुरु हुनेबित्तिकै",
    // Academy
    "The future starts here":"भविष्य यहीँबाट सुरु हुन्छ","Tomorrow's":"भोलिका","Leopards.":"लेपर्ड्स।",
    "A strong club invests in the next generation. Youth football, coaching and pathways can help young players across Surkhet and Karnali grow with the game.":"बलियो क्लबले आउँदो पुस्तामा लगानी गर्छ। युवा फुटबल, प्रशिक्षण र अवसरका बाटाहरूले सुर्खेत र कर्णालीका युवा खेलाडीहरूलाई खेलसँगै अघि बढ्न मद्दत गर्न सक्छन्।",
    "Snow Leopards Academy":"स्नो लेपर्ड एकेडेमी","Dream here.":"यहीँ सपना देखौँ।","Rise from here.":"यहीँबाट माथि उठौँ।",
    "Developing confidence, skill and a love of football — with a pathway for the region's next generation.":"आत्मविश्वास, सीप र फुटबलप्रतिको माया विकास गर्दै — यस क्षेत्रको आगामी पुस्ताका लागि अघि बढ्ने बाटोसहित।",
    "Academy enquiries ↗":"एकेडेमी सम्बन्धी सोधपुछ ↗","Grassroots football":"तल्लो तहको फुटबल",
    "Welcoming young players into the game through fun, safe and structured football experiences.":"रमाइलो, सुरक्षित र व्यवस्थित फुटबल अनुभवमार्फत युवा खेलाडीहरूलाई खेलमा स्वागत गर्दै।",
    "A pathway to progress":"प्रगतिको बाटो",
    "Coaching, development and opportunities to grow as players and as teammates.":"प्रशिक्षण, विकास र खेलाडी तथा साथीका रूपमा बढ्ने अवसरहरू।",
    // History
    "Our story, still being written":"हाम्रो कथा, अझै लेखिँदै छ","The roots.":"जरा।","The journey.":"यात्रा।",
    "The club's official milestones, founding story and achievements can be added here as they are confirmed. The timeline is designed to grow with the institution.":"क्लबका आधिकारिक कोसेढुङ्गा, स्थापना कथा र उपलब्धिहरू पुष्टि भएपछि यहाँ थप्न सकिन्छ। समयरेखा संस्थासँगै बढ्ने गरी बनाइएको हो।",
    "The region":"क्षेत्र","Karnali — a source of identity, resilience and inspiration.":"कर्णाली — पहिचान, सहनशीलता र प्रेरणाको स्रोत।",
    "The home":"घर","Surkhet — the place and people at the heart of the badge.":"सुर्खेत — प्रतीकको मुटुमा रहेको ठाउँ र मानिसहरू।",
    "The club":"क्लब","The Snow Leopards bring the region together through football.":"स्नो लेपर्ड्सले फुटबलमार्फत क्षेत्रलाई एकताबद्ध गर्छन्।",
    "The future":"भविष्य","A new chapter shaped by supporters, players and community.":"समर्थक, खेलाडी र समुदायले आकार दिने नयाँ अध्याय।",
    // News
    "Inside the den":"गुफाभित्रबाट","Latest from":"ताजा खबर","the club.":"क्लबबाट।",
    "Official club announcements, team updates, community stories and behind-the-scenes coverage will live here.":"आधिकारिक क्लब घोषणा, टोली अपडेट, सामुदायिक कथा र पर्दापछाडिका सामग्री यहीँ आउनेछन्।",
    "Club · Welcome":"क्लब · स्वागत","A new roar rises from Karnali":"कर्णालीबाट नयाँ गर्जन उठ्दैछ",
    "The Snow Leopards' story begins with the people and pride of Surkhet.":"स्नो लेपर्ड्सको कथा सुर्खेतका जनता र गौरवबाट सुरु हुन्छ।",
    "Our region. Our people.":"हाम्रो क्षेत्र। हाम्रा जनता।",
    "Stories celebrating the communities behind the badge.":"प्रतीकपछाडिका समुदायलाई उत्सव मनाउने कथाहरू।",
    "Team":"टोली","Inside the Snow Leopards":"स्नो लेपर्ड्सभित्र","Training, preparation and club updates.":"अभ्यास, तयारी र क्लब अपडेट।",
    "our journey.":"हाम्रो यात्रामा।",
    // Owners
    
    "Meet our owners":"हाम्रा संचालकहरूलाई भेट्नुहोस्","Our":"हाम्रा","owners.":"संचालकहरू।",
    "United by football. Driven by ambition. Inspired by Karnali.":"फुटबलले जोडेको। महत्त्वाकांक्षाले डोर्‍याएको। कर्णालीबाट प्रेरित।",
    "Behind Surkhet Karnali FC is an ownership team bringing together professional expertise from Nepal and Australia across business, technology, real estate and industrial leadership.":"सुर्खेत कर्णाली एफसीको पछाडि नेपाल र अस्ट्रेलियाबाट व्यवसाय, प्रविधि, घरजग्गा र औद्योगिक नेतृत्वको पेशागत विशेषज्ञता एकै ठाउँमा ल्याउने संचालक टोली छ।",
    "With a shared vision of establishing a competitive and sustainable football institution, our owners aim to empower local talent, strengthen community pride and elevate Karnali's presence on the national football stage.":"प्रतिस्पर्धी र दिगो फुटबल संस्था स्थापना गर्ने साझा दृष्टिसहित हाम्रा संचालकहरूले स्थानीय प्रतिभालाई सशक्त बनाउने, सामुदायिक गौरव बलियो बनाउने र राष्ट्रिय फुटबल मञ्चमा कर्णालीको उपस्थिति उचाल्ने लक्ष्य राखेका छन्।",
    "Club Owner":"क्लब संचालक",
    "Real Estate":"घरजग्गा","Technology & Digital Innovation":"प्रविधि र डिजिटल नवप्रवर्तन",
    "Industrial & Business Leadership":"औद्योगिक र व्यावसायिक नेतृत्व","Franchise Development":"फ्रेन्चाइज विकास",
    "Sabin Shrestha":"सबिन श्रेष्ठ","Sujit Basnet":"सुजित बस्नेत","Digen Shrestha":"दिगेन श्रेष्ठ","Rachit Kumar Agrawal":"रचित कुमार अग्रवाल",
    "Sabin Shrestha is an Australia-based real estate professional serving as Sales Manager at Raine & Horne, Melbourne. With a background in sales management, negotiation, residential development and client relationships, Sabin brings a business-focused perspective to Surkhet Karnali FC.":"सबिन श्रेष्ठ अस्ट्रेलियामा आधारित घरजग्गा पेशाकर्मी हुन्, जो मेलबर्नको Raine & Horne मा सेल्स म्यानेजरका रूपमा कार्यरत छन्। बिक्री व्यवस्थापन, वार्ता, आवासीय विकास र ग्राहक सम्बन्धको पृष्ठभूमिसहित सबिनले सुर्खेत कर्णाली एफसीमा व्यवसायकेन्द्रित दृष्टिकोण ल्याउँछन्।",
    "His professional expertise provides a strong foundation for developing commercial partnerships, strengthening supporter relationships and connecting the club with the wider Nepalese community in Australia and beyond.":"उनको पेशागत विशेषज्ञताले व्यावसायिक साझेदारी विकास गर्न, समर्थकसँगको सम्बन्ध बलियो बनाउन र क्लबलाई अस्ट्रेलिया तथा बाहिरका व्यापक नेपाली समुदायसँग जोड्न बलियो आधार दिन्छ।",
    "Sujit Basnet is a Melbourne-based technology professional with two decades of experience spanning information technology, systems analysis, marketing and digital operations. Associated with Tenzing Limited, he also holds professional certifications in Scrum product ownership and PRINCE2.":"सुजित बस्नेत मेलबर्नमा आधारित प्रविधि पेशाकर्मी हुन्, जससँग सूचना प्रविधि, प्रणाली विश्लेषण, मार्केटिङ र डिजिटल सञ्चालनमा दुई दशकको अनुभव छ। Tenzing Limited सँग आबद्ध उनीसँग Scrum प्रोडक्ट ओनरसिप र PRINCE2 का पेशागत प्रमाणपत्रहरू पनि छन्।",
    "Sujit brings a technology-driven perspective to Surkhet Karnali FC, with expertise that can support digital transformation, operational efficiency, data-driven decision-making and innovative fan engagement as the club develops into a modern football institution.":"सुजितले सुर्खेत कर्णाली एफसीमा प्रविधिमुखी दृष्टिकोण ल्याउँछन्। क्लब आधुनिक फुटबल संस्थाका रूपमा विकसित हुँदै जाँदा उनको विशेषज्ञताले डिजिटल रूपान्तरण, सञ्चालन दक्षता, तथ्याङ्कमा आधारित निर्णय र नवीन समर्थक सहभागितामा सहयोग गर्न सक्छ।",
    "Digen Shrestha is a business leader. His background in industrial leadership and business management brings valuable commercial and organisational expertise to Surkhet Karnali FC.":"दिगेन श्रेष्ठ एक व्यावसायिक अगुवा हुन्। औद्योगिक नेतृत्व र व्यवसाय व्यवस्थापनको उनको पृष्ठभूमिले सुर्खेत कर्णाली एफसीमा महत्त्वपूर्ण व्यावसायिक र संगठनात्मक विशेषज्ञता ल्याउँछ।",
    "As part of the ownership team, Digen brings a business perspective to the club's ambition of establishing a sustainable football organisation, building strong corporate relationships and creating meaningful opportunities for football development across Karnali Province.":"संचालक टोलीको सदस्यका रूपमा दिगेनले दिगो फुटबल संगठन स्थापना गर्ने, बलियो कर्पोरेट सम्बन्ध निर्माण गर्ने र कर्णाली प्रदेशभर फुटबल विकासका सार्थक अवसर सिर्जना गर्ने क्लबको महत्त्वाकांक्षामा व्यावसायिक दृष्टिकोण ल्याउँछन्।",
    "Rachit Kumar Agrawal is a club owner of Surkhet Karnali FC and was part of the successful initiative to secure Surkhet's franchise in the inaugural Nepal Football League.":"रचित कुमार अग्रवाल सुर्खेत कर्णाली एफसीका संचालक टोली सदस्य हुन् र पहिलो संस्करणको नेपाल फुटबल लिगमा सुर्खेतको फ्रेन्चाइज सुरक्षित गर्ने सफल पहलका हिस्सा थिए।",
    "As part of the club's ownership group, he contributes to a collective vision of building a professionally managed, commercially sustainable and community-focused football institution that represents the identity and aspirations of Karnali on Nepal's national sporting stage.":"क्लबको संचालक समूहको सदस्यका रूपमा उनले नेपालको राष्ट्रिय खेल मञ्चमा कर्णालीको पहिचान र आकांक्षाको प्रतिनिधित्व गर्ने, व्यावसायिक रूपमा व्यवस्थित, आर्थिक रूपमा दिगो र समुदायकेन्द्रित फुटबल संस्था निर्माण गर्ने सामूहिक दृष्टिमा योगदान गर्छन्।",
    // Contact
    "Be part of the story":"कथाको हिस्सा बन्नुहोस्","Stand with":"साथ दिनुहोस्","the Leopards.":"लेपर्ड्सलाई।",
    "For supporter, media, commercial and community enquiries, contact a member of the club team below.":"समर्थक, मिडिया, व्यावसायिक र सामुदायिक सोधपुछका लागि तलका क्लब टोली सदस्यलाई सम्पर्क गर्नुहोस्।",
    "For supporter, media, commercial and community enquiries, contact the club team below.":"समर्थक, मिडिया, व्यावसायिक र सामुदायिक सोधपुछका लागि तलको क्लब टोलीलाई सम्पर्क गर्नुहोस्।",
    "General enquiries":"सामान्य सोधपुछ","Club administration":"क्लब प्रशासन","Email the club ↗":"क्लबलाई इमेल गर्नुहोस् ↗",
    "Email":"इमेल","WhatsApp":"व्हाट्सएप",
    // 404 page
    "Error 404":"त्रुटि ४०४","Page not":"पृष्ठ","found.":"फेला परेन।",
    "The page you are looking for has moved or no longer exists.":"तपाईंले खोज्नुभएको पृष्ठ सारिएको छ वा अब उपलब्ध छैन।",
    "Back to home ↗":"गृहपृष्ठमा फर्कनुहोस् ↗",
    "Page not found | Surkhet Karnali FC":"पृष्ठ फेला परेन | सुर्खेत कर्णाली एफसी",
    "This page could not be found on the Surkhet Karnali FC website.":"यो पृष्ठ सुर्खेत कर्णाली एफसीको वेबसाइटमा फेला परेन।",
    "Get in touch":"सम्पर्क गर्नुहोस्",
    "For supporter, partnership and community enquiries, email or message either club contact.":"समर्थक, साझेदारी र सामुदायिक सोधपुछका लागि कुनै पनि क्लब सम्पर्कलाई इमेल वा सन्देश गर्नुहोस्।",
    "Join the family":"परिवारमा सामेल हुनुहोस्",
    "Follow the club's official channels for supporter news and membership updates.":"समर्थक समाचार र सदस्यता अपडेटका लागि क्लबका आधिकारिक च्यानलहरू पछ्याउनुहोस्।",
    "Commercial":"व्यावसायिक","Partner with us":"हामीसँग साझेदारी गर्नुहोस्",
    "Help build a lasting football institution for Karnali.":"कर्णालीका लागि दिगो फुटबल संस्था बनाउन सहयोग गर्नुहोस्।",
    "Community":"समुदाय","Grow the game":"खेललाई अघि बढाउनुहोस्",
    "Connect with future academy and grassroots programmes.":"भविष्यका एकेडेमी र तल्लो तहका कार्यक्रमसँग जोडिनुहोस्।",
    // Contact form
    "Send us a message":"हामीलाई सन्देश पठाउनुहोस्",
    "Full name":"पूरा नाम",
    "Email address":"इमेल ठेगाना",
    "Enquiry type":"सोधपुछको प्रकार",
    "Select an enquiry type":"सोधपुछको प्रकार छान्नुहोस्",
    "Supporter enquiries":"समर्थकसम्बन्धी सोधपुछ",
    "Media":"मिडिया",
    "Subject":"विषय",
    "Message":"सन्देश",
    "Send message":"सन्देश पठाउनुहोस्",
    "Privacy notice":"गोपनीयता सूचना",
    "Sending your message…":"सन्देश पठाइँदै छ…",
    "Your message has been sent.":"तपाईंको सन्देश पठाइएको छ।",
    "We couldn’t send your message. Please try again or use the club administration email above.":"तपाईंको सन्देश पठाउन सकिएन। फेरि प्रयास गर्नुहोस् वा माथि दिइएको क्लब प्रशासनको इमेल प्रयोग गर्नुहोस्।",
    "Too many messages have been submitted recently. Please wait up to 10 minutes and try again.":"हालै धेरै सन्देश पठाइएका छन्। बढीमा १० मिनेट पर्खेर फेरि प्रयास गर्नुहोस्।",
    "Contact form":"सम्पर्क फारम",
    "When you submit the contact form, your name, email address, enquiry type, subject and message are emailed to club administration so the club can respond.":"सम्पर्क फारम पठाउँदा तपाईंको नाम, इमेल ठेगाना, सोधपुछको प्रकार, विषय र सन्देश क्लब प्रशासनलाई इमेल गरिन्छ ताकि क्लबले जवाफ दिन सकोस्।",
    "Loading the spam check…":"स्प्याम जाँच लोड हुँदै छ…",
    "Complete the spam check to send your message.":"सन्देश पठाउन स्प्याम जाँच पूरा गर्नुहोस्।",
    "The spam check is unavailable. Refresh the page or use the club administration email above.":"स्प्याम जाँच उपलब्ध छैन। पृष्ठ रिफ्रेस गर्नुहोस् वा माथि दिइएको क्लब प्रशासनको इमेल प्रयोग गर्नुहोस्।",
    "This enquiry was submitted recently. If it is urgent, use the club administration email above.":"यो सोधपुछ हालै पठाइएको छ। अत्यावश्यक भए माथि दिइएको क्लब प्रशासनको इमेल प्रयोग गर्नुहोस्।",
    "Cloudflare Turnstile checks for automated submissions. The form uses hashed identifiers, including a hashed copy of your IP address kept only briefly in the server's memory, to limit repeated submissions.":"Cloudflare Turnstile ले स्वचालित फारम पेस गर्ने प्रयास जाँच गर्छ। दोहोरिने पेसहरू सीमित गर्न फारमले ह्यास गरिएका पहिचान कोड प्रयोग गर्छ, जसमा सर्भरको मेमोरीमा छोटो समयका लागि मात्र राखिने तपाईंको IP ठेगानाको ह्यास गरिएको प्रति पनि पर्छ।",
    // Privacy and legal pages
    "Website information":"वेबसाइट जानकारी",
    "Your privacy.":"तपाईंको गोपनीयता।","Simply explained.":"सजिलो रूपमा बुझाइएको।",
    "This website uses Google Analytics and provides a contact form and a partnership enquiry form.":"यो वेबसाइटमा Google Analytics प्रयोग गरिन्छ र सम्पर्क फारम तथा साझेदारी सोधपुछ फारम उपलब्ध छन्।",
    "Language preference":"भाषा रोजाइ",
    "Hosting and technical information":"होस्टिङ र प्राविधिक जानकारी","Firebase Hosting may process standard technical information such as IP address, browser type, requested page, and timestamps to deliver and protect the website. These logs are handled by Google/Firebase under its own terms and privacy practices.":"वेबसाइट सञ्चालन र सुरक्षा गर्न Firebase Hosting ले आईपी ठेगाना, ब्राउजर प्रकार, माग गरिएको पृष्ठ र समयजस्ता मानक प्राविधिक जानकारी प्रशोधन गर्न सक्छ। यी लगहरू Google/Firebase का आफ्नै सर्त र गोपनीयता अभ्यासअनुसार व्यवस्थापन हुन्छन्।",
    "Fonts":"फन्ट",
    "Cookies and third-party services":"कुकी र तेस्रो पक्षका सेवा","Google Analytics may use cookies to measure visits and interactions across this website. It records clicks on email or WhatsApp links, which share button is used on a news article, on the contact page whether an enquiry was sent or failed and the enquiry type you chose, and on the partner page whether a partnership enquiry was sent or failed, the partnership type you chose and whether you are in Nepal, Australia or another country. Your name, company, email address, phone number, subject and message are never sent to Google Analytics. Google processes this information under its privacy practices. You can manage cookies through your browser settings.":"यो वेबसाइटका भ्रमण र अन्तरक्रिया मापन गर्न Google Analytics ले कुकीहरू प्रयोग गर्न सक्छ। यसले इमेल वा WhatsApp लिङ्कमा गरिएका क्लिकहरू, समाचार लेखमा कुन सेयर बटन प्रयोग भयो, सम्पर्क पृष्ठमा सोधपुछ पठाइयो वा असफल भयो र तपाईंले छानेको सोधपुछको प्रकार, र साझेदार पृष्ठमा साझेदारी सोधपुछ पठाइयो वा असफल भयो, तपाईंले छानेको साझेदारीको प्रकार र तपाईं नेपाल, अस्ट्रेलिया वा अन्य देशमा हुनुहुन्छ भन्ने कुरा रेकर्ड गर्छ। तपाईंको नाम, कम्पनी, इमेल ठेगाना, फोन नम्बर, विषय र सन्देश कहिल्यै Google Analytics मा पठाइँदैन। Google ले आफ्ना गोपनीयता अभ्यासअनुसार यो जानकारी प्रशोधन गर्छ। कुकीहरू आफ्नो ब्राउजरको सेटिङबाट व्यवस्थापन गर्न सक्नुहुन्छ।",
    "Visitors from the European Union, the United Kingdom and Switzerland are asked before analytics cookies are used. Anyone can change their choice at any time.":"युरोपेली संघ, बेलायत र स्विट्जरल्यान्डका आगन्तुकहरूलाई एनालिटिक्स कुकी प्रयोग गर्नुअघि सोधिन्छ। जोसुकैले जुनसुकै बेला आफ्नो छनोट बदल्न सक्नुहुन्छ।",
    "Cookie settings":"कुकी सेटिङ",
    "This website is run by Surkhet Karnali FC, Surkhet, Karnali Province, Nepal. The club is responsible for the personal information described in this notice. You can contact us using the details at the end of this notice.":"यो वेबसाइट सुर्खेत कर्णाली एफसी, सुर्खेत, कर्णाली प्रदेश, नेपालले सञ्चालन गर्छ। यस सूचनामा उल्लेख गरिएका व्यक्तिगत जानकारीको जिम्मेवारी क्लबको हो। यस सूचनाको अन्त्यमा दिइएको विवरणमार्फत हामीलाई सम्पर्क गर्न सक्नुहुन्छ।",
    "Your selected language, and your cookie choice if you make one, are stored in your browser using local storage. This keeps your choices between visits. You can remove them by clearing this site's browser data.":"तपाईंले रोजेको भाषा, र तपाईंले कुकी छनोट गर्नुभएको भए त्यो छनोट, तपाईंको ब्राउजरको लोकल स्टोरेजमा राखिन्छ। यसले भ्रमणहरूबीच तपाईंका छनोटहरू कायम राख्छ। यो साइटको ब्राउजर डाटा हटाएर तिनीहरू मेटाउन सक्नुहुन्छ।",
    "The fonts used on this website are stored on our own website, so your browser does not contact Google Fonts or other font services.":"यस वेबसाइटमा प्रयोग गरिएका फन्टहरू हाम्रै वेबसाइटमा राखिएका छन्, त्यसैले तपाईंको ब्राउजरले Google Fonts वा अन्य फन्ट सेवासँग सम्पर्क गर्दैन।",
    "Cloudflare Turnstile may process technical information such as your IP address and browser details to tell people and automated programs apart. The hashed identifiers are kept only briefly and are removed automatically.":"मानिस र स्वचालित प्रोग्राम छुट्याउन Cloudflare Turnstile ले तपाईंको IP ठेगाना र ब्राउजर विवरण जस्ता प्राविधिक जानकारी प्रशोधन गर्न सक्छ। ह्यास गरिएका पहिचान कोड छोटो समयका लागि मात्र राखिन्छन् र स्वतः हटाइन्छन्।",
    "We use your enquiry only to reply to you and to keep a record of our correspondence. Enquiry emails are kept for up to two years after our last reply and are then deleted.":"हामी तपाईंको सोधपुछ तपाईंलाई जवाफ दिन र हाम्रो पत्राचारको अभिलेख राख्न मात्र प्रयोग गर्छौं। सोधपुछ इमेलहरू हाम्रो अन्तिम जवाफपछि बढीमा दुई वर्षसम्म राखिन्छन् र त्यसपछि मेटाइन्छन्।",
    "Legal basis":"कानुनी आधार",
    "We use analytics cookies with your consent where the law requires it. We reply to enquiries, including partnership enquiries, because you asked us to. We run, measure and protect this website based on the club's legitimate interests.":"कानुनले आवश्यक ठानेको अवस्थामा हामी तपाईंको सहमतिमा मात्र एनालिटिक्स कुकी प्रयोग गर्छौं। तपाईंले अनुरोध गर्नुभएकाले हामी साझेदारी सोधपुछसहित सबै सोधपुछको जवाफ दिन्छौं। क्लबको वैध हितका आधारमा हामी यो वेबसाइट सञ्चालन, मापन र सुरक्षा गर्छौं।",
    "Who receives your information":"तपाईंको जानकारी कसले प्राप्त गर्छ",
    "We use Google (Firebase hosting, Google Cloud, Google Workspace email and Google Analytics) and Cloudflare (Turnstile) to run this website. They may process information in the United States and other countries outside Nepal or your own country, under their own data protection terms and safeguards. We do not sell your personal information or use it for advertising.":"यो वेबसाइट चलाउन हामी Google (Firebase होस्टिङ, Google Cloud, Google Workspace इमेल र Google Analytics) र Cloudflare (Turnstile) प्रयोग गर्छौं। उनीहरूले आफ्नै डाटा संरक्षण सर्त र सुरक्षा उपायअन्तर्गत संयुक्त राज्य अमेरिका तथा नेपाल वा तपाईंको देशबाहिरका अन्य देशमा जानकारी प्रशोधन गर्न सक्छन्। हामी तपाईंको व्यक्तिगत जानकारी बेच्दैनौं र विज्ञापनका लागि प्रयोग गर्दैनौं।",
    "Your rights":"तपाईंका अधिकार",
    "Depending on where you live, you may have the right to ask for a copy of your personal information, to have it corrected or deleted, to object to or restrict how we use it, and to withdraw your consent at any time. Contact us to make a request, and we will reply within 30 days. You may also complain to the data protection authority in your country.":"तपाईं बस्ने ठाउँअनुसार, तपाईंलाई आफ्नो व्यक्तिगत जानकारीको प्रतिलिपि माग्ने, त्यसलाई सच्याउन वा मेटाउन लगाउने, हामीले त्यसको प्रयोग गर्ने तरिकामा आपत्ति जनाउने वा सीमित गर्ने, र जुनसुकै बेला आफ्नो सहमति फिर्ता लिने अधिकार हुन सक्छ। अनुरोध गर्न हामीलाई सम्पर्क गर्नुहोस्, हामी ३० दिनभित्र जवाफ दिनेछौं। तपाईं आफ्नो देशको डाटा संरक्षण निकायमा उजुरी पनि गर्न सक्नुहुन्छ।",
    "Children":"बालबालिका",
    "This website is for a general audience. If you are under 16, please ask a parent or guardian before sending us your personal information.":"यो वेबसाइट सर्वसाधारणका लागि हो। तपाईं १६ वर्षभन्दा कम उमेरको हुनुहुन्छ भने हामीलाई व्यक्तिगत जानकारी पठाउनुअघि आफ्ना अभिभावक वा संरक्षकलाई सोध्नुहोस्।",
    "We will update this notice if the website starts collecting other information or adds new services. Last updated: 8 December 2026.":"वेबसाइटले अन्य जानकारी सङ्कलन गर्न थालेमा वा नयाँ सेवा थपेमा हामी यो सूचना अद्यावधिक गर्नेछौं। अन्तिम अद्यावधिक: ८ डिसेम्बर २०२६।",
    "By using this website, you agree to these terms and to use the website lawfully and responsibly.":"यो वेबसाइट प्रयोग गरेर तपाईं यी सर्तहरू र वेबसाइटलाई कानुनसम्मत तथा जिम्मेवारीपूर्वक प्रयोग गर्न सहमत हुनुहुन्छ।",
    "This website is operated by Surkhet Karnali FC, Surkhet, Karnali Province, Nepal.":"यो वेबसाइट सुर्खेत कर्णाली एफसी, सुर्खेत, कर्णाली प्रदेश, नेपालद्वारा सञ्चालित छ।",
    "The club publishes only names, marks and images it is authorised to use. If you believe any content is inaccurate or infringes your rights, contact us and we will review it promptly.":"क्लबले प्रयोग गर्ने अधिकार भएका नाम, चिह्न र तस्बिर मात्र प्रकाशित गर्छ। कुनै सामग्री गलत छ वा तपाईंको अधिकार हनन गर्छ भन्ने लागेमा हामीलाई सम्पर्क गर्नुहोस्, हामी तुरुन्तै समीक्षा गर्नेछौं।",
    "Photo credits and permissions":"तस्बिर श्रेय र अनुमति",
    "Third-party photographs are credited where they appear and are used under their licence terms. People shown on this website have agreed to be featured.":"तेस्रो पक्षका तस्बिरहरूको श्रेय तिनीहरू देखिने ठाउँमै दिइएको छ र तिनीहरूको इजाजतपत्रका सर्तअनुसार प्रयोग गरिएका छन्। यस वेबसाइटमा देखाइएका व्यक्तिहरू समावेश हुन सहमत भएका छन्।",
    "If you find a security problem with this website, please report it to us using the contact details below. Do not access information that isn't yours or disrupt the website while doing so.":"यस वेबसाइटमा कुनै सुरक्षा समस्या भेटिएमा तल दिइएको सम्पर्क विवरणमार्फत हामीलाई जानकारी दिनुहोस्। त्यसो गर्दा आफ्नो नभएको जानकारी नहेर्नुहोस् र वेबसाइटमा अवरोध नपुर्‍याउनुहोस्।",
    "Governing law":"लागू हुने कानुन",
    "These terms are governed by the laws of Nepal. If you use this website from another country, you keep any rights under your local laws that cannot be excluded.":"यी सर्तहरू नेपालको कानुनअनुसार सञ्चालित हुन्छन्। तपाईं अर्को देशबाट यो वेबसाइट प्रयोग गर्नुहुन्छ भने त्यहाँको कानुनअन्तर्गत हटाउन नसकिने अधिकारहरू तपाईंसँगै रहन्छन्।",
    "We may update these terms when the website or club services change. Last updated: 3 December 2026.":"वेबसाइट वा क्लबका सेवाहरू परिवर्तन हुँदा हामी यी सर्तहरू अद्यावधिक गर्न सक्छौं। अन्तिम अद्यावधिक: ३ डिसेम्बर २०२६।",
    "Links to other sites":"अन्य साइटका लिङ्क",
    "This website links to the club's Facebook, Instagram and TikTok pages. Nothing is loaded from Facebook, Instagram or TikTok while you browse this website. If you open those links, Meta's privacy practices apply to Facebook and Instagram, and TikTok's privacy practices apply to TikTok.":"यो वेबसाइटमा क्लबको फेसबुक, इन्स्टाग्राम र टिकटक पेजका लिङ्क छन्। यो वेबसाइट हेर्दा फेसबुक, इन्स्टाग्राम वा टिकटकबाट केही पनि लोड हुँदैन। ती लिङ्क खोलेमा फेसबुक र इन्स्टाग्रामका लागि मेटाको, र टिकटकका लागि टिकटकको गोपनीयता अभ्यास लागू हुन्छ।","Links opened on another website are subject to that website's privacy practices. We do not control how third parties handle information.":"अर्को वेबसाइटमा खोलिने लिङ्क त्यस वेबसाइटको गोपनीयता अभ्यासअनुसार हुन्छ। तेस्रो पक्षले जानकारी कसरी व्यवस्थापन गर्छ त्यसमा हाम्रो नियन्त्रण हुँदैन।",
    "Changes":"परिवर्तनहरू",
    "For privacy questions, please use the contact details published on the club's Contact page when they become available.":"गोपनीयता सम्बन्धी प्रश्नका लागि उपलब्ध भएपछि क्लबको सम्पर्क पृष्ठमा प्रकाशित सम्पर्क विवरण प्रयोग गर्नुहोस्।",
    "For privacy questions, please use the contact details published on the club's":"गोपनीयता सम्बन्धी प्रश्नका लागि क्लबको उपलब्ध सम्पर्क विवरण प्रयोग गर्नुहोस्—",
    "Contact page":"सम्पर्क पृष्ठ","when they become available.":"जब उपलब्ध हुन्छ।",
    "For privacy questions, contact the club at":"गोपनीयता सम्बन्धी प्रश्नका लागि क्लबलाई सम्पर्क गर्नुहोस्:",
    "Legal & terms.":"कानुनी र सर्तहरू।","Know the ground.":"आधार कुरा थाहा पाउनुहोस्।",
    
    "Website content":"वेबसाइट सामग्री","Surkhet Karnali FC information is provided for general information. Fixtures, announcements, profiles, and other details may change and should not be treated as guaranteed until confirmed by the club through an official channel.":"सुर्खेत कर्णाली एफसीको जानकारी सामान्य उद्देश्यका लागि दिइएको हो। खेल तालिका, घोषणा, प्रोफाइल र अन्य विवरण परिवर्तन हुन सक्छन् र क्लबले आधिकारिक माध्यमबाट पुष्टि नगरुञ्जेल निश्चित नठान्नुहोस्।",
    "Club and brand status":"क्लब र ब्रान्ड स्थिति",
    "Copyright and trademarks":"प्रतिलिपि अधिकार र ट्रेडमार्क","Unless stated otherwise, the website's original text, design, club crest, photographs, and other brand assets should not be reproduced commercially or used to suggest endorsement without permission. Third-party rights remain with their respective owners.":"अन्यथा उल्लेख नभएसम्म वेबसाइटको मौलिक पाठ, डिजाइन, क्लब लोगो, तस्बिर र ब्रान्ड सामग्री अनुमति बिना व्यावसायिक पुनरुत्पादन वा समर्थनको दाबी गर्न प्रयोग गर्न हुँदैन। तेस्रो पक्षका अधिकार सम्बन्धित अधिकारधारकहरूमै रहन्छन्।",
    
    "Acceptable use":"स्वीकार्य प्रयोग","Do not attempt to disrupt the website, access restricted systems, distribute malicious code, impersonate the club, or use the site in a way that infringes the rights of others.":"वेबसाइट अवरुद्ध गर्ने, प्रतिबन्धित प्रणालीमा प्रवेश गर्ने, हानिकारक कोड फैलाउने, क्लबको नक्कल गर्ने वा अरूको अधिकार उल्लङ्घन गर्ने गरी वेबसाइट प्रयोग नगर्नुहोस्।",
    "External links":"बाह्य लिङ्क","Other websites linked from this site are controlled by their operators. Their availability and content are outside this site's control.":"यस साइटबाट जोडिएका अन्य वेबसाइटहरू तिनका सञ्चालकले नियन्त्रण गर्छन्। तिनको उपलब्धता र सामग्री यस साइटको नियन्त्रणबाहिर छन्।",
    "Availability and liability":"उपलब्धता र दायित्व","The website is provided as available. Reasonable care is taken, but uninterrupted operation, completeness, and freedom from errors cannot be guaranteed. Nothing here limits rights or liabilities that cannot lawfully be excluded.":"वेबसाइट उपलब्ध अवस्थामा प्रदान गरिएको छ। उचित ध्यान दिइन्छ, तर निर्बाध सञ्चालन, पूर्णता र त्रुटिमुक्त हुने ग्यारेन्टी गर्न सकिँदैन। यहाँ कानुनी रूपमा हटाउन नमिल्ने अधिकार वा दायित्व सीमित गरिएको छैन।",
    
    "For permissions or legal questions, please use the details published on the club's Contact page when available.":"अनुमति वा कानुनी प्रश्नका लागि उपलब्ध भएपछि क्लबको सम्पर्क पृष्ठमा प्रकाशित विवरण प्रयोग गर्नुहोस्।",
    "For permissions or legal questions, please use the details published on the club's":"अनुमति वा कानुनी प्रश्नका लागि क्लबको प्रकाशित विवरण प्रयोग गर्नुहोस्—",
    "when available.":"जब उपलब्ध हुन्छ।",
    "For permissions or legal questions, contact the club at":"अनुमति वा कानुनी प्रश्नका लागि क्लबलाई सम्पर्क गर्नुहोस्:",
    "U-12":"यू-१२","U-18":"यू-१८",
    "Surkhet Karnali FC | The Snow Leopards":"सुर्खेत कर्णाली एफसी | स्नो लेपर्ड्स",
    "The Club | Surkhet Karnali FC":"क्लब | सुर्खेत कर्णाली एफसी",
    "Match Centre | Surkhet Karnali FC":"म्याच केन्द्र | सुर्खेत कर्णाली एफसी",
    "Official Kits | Surkhet Karnali FC":"आधिकारिक जर्सी | सुर्खेत कर्णाली एफसी",
    "Supporter Membership | Surkhet Karnali FC":"समर्थक सदस्यता | सुर्खेत कर्णाली एफसी",
    "Snow Leopards Academy | Surkhet Karnali FC":"स्नो लेपर्ड एकेडेमी | सुर्खेत कर्णाली एफसी",
    "News | Surkhet Karnali FC":"समाचार | सुर्खेत कर्णाली एफसी",
    "Partners & Sponsors | Surkhet Karnali FC":"साझेदार र प्रायोजक | सुर्खेत कर्णाली एफसी",
    "Owners | Surkhet Karnali FC":"संचालकहरू | सुर्खेत कर्णाली एफसी",
    "Our History | Surkhet Karnali FC":"हाम्रो इतिहास | सुर्खेत कर्णाली एफसी",
    // Become a partner
    "Become a partner":"साझेदार बन्नुहोस्",
    "Become a partner →":"साझेदार बन्नुहोस् →",
    "Join the Snow Leopards as a founding partner and connect your brand with supporters in Karnali, across Nepal and around the world.":"संस्थापक साझेदारका रूपमा स्नो लेपर्ड्समा जोडिनुहोस् र आफ्नो ब्रान्डलाई कर्णाली, नेपालभर र विश्वभरका समर्थकसँग जोड्नुहोस्।",
    "Become a Partner | Surkhet Karnali FC":"साझेदार बन्नुहोस् | सुर्खेत कर्णाली एफसी",
    "Join the Surkhet Karnali FC Founding Partnership Programme. Connect your brand with football fans in Karnali, across Nepal and in the Nepali community worldwide.":"सुर्खेत कर्णाली एफसीको संस्थापक साझेदारी कार्यक्रममा सहभागी हुनुहोस्। आफ्नो ब्रान्डलाई कर्णाली, नेपालभर र विश्वभरका नेपाली समुदायका फुटबलप्रेमीसँग जोड्नुहोस्।",
    "Founding Partnership Programme":"संस्थापक साझेदारी कार्यक्रम",
    "Build the future.":"भविष्य निर्माण गरौं।",
    "Be part of the roar.":"गर्जनको हिस्सा बनौं।",
    "More than a sponsorship. An opportunity to shape the future of football in Karnali and connect your brand with a passionate community across the world.":"प्रायोजनभन्दा धेरै। कर्णालीमा फुटबलको भविष्य निर्माण गर्ने र आफ्नो ब्रान्डलाई विश्वभरका उत्साही समुदायसँग जोड्ने अवसर।",
    "Regional pride":"क्षेत्रीय गौरव",
    "Stand with a club built for Surkhet and the people of Karnali Province.":"सुर्खेत र कर्णाली प्रदेशका जनताका लागि बनेको क्लबसँग उभिनुहोस्।",
    "Global community":"विश्वव्यापी समुदाय",
    "Reach Nepali supporters in Nepal, Australia and around the world.":"नेपाल, अस्ट्रेलिया र विश्वभरका नेपाली समर्थकसम्म पुग्नुहोस्।",
    "Shared ambition":"साझा महत्त्वाकांक्षा",
    "Grow with a new club built on professional standards and long-term ambition.":"व्यावसायिक मापदण्ड र दीर्घकालीन महत्त्वाकांक्षामा आधारित नयाँ क्लबसँगै अघि बढ्नुहोस्।",
    "Choose your partnership":"आफ्नो साझेदारी छान्नुहोस्",
    "Grow your brand.":"आफ्नो ब्रान्ड बढाउनुहोस्।",
    "Support our journey.":"हाम्रो यात्रामा साथ दिनुहोस्।",
    "Every partnership is tailored to your goals. Tell us what you would like to achieve and we will prepare a proposal for you.":"हरेक साझेदारी तपाईंको लक्ष्यअनुसार तयार गरिन्छ। तपाईं के हासिल गर्न चाहनुहुन्छ, हामीलाई बताउनुहोस्; हामी तपाईंका लागि प्रस्ताव तयार गर्नेछौं।",
    "All partnership benefits are subject to confirmation of Nepal Football League commercial rights.":"सबै साझेदारी सुविधाहरू नेपाल फुटबल लिगको व्यावसायिक अधिकार पुष्टि भएपछि मात्र लागू हुनेछन्।",
    "Your brand. Our journey. One roar.":"तपाईंको ब्रान्ड। हाम्रो यात्रा। एउटै गर्जन।",
    "Request a partnership proposal":"साझेदारी प्रस्ताव माग्नुहोस्",
    "Register your interest in partnering with Surkhet Karnali FC. Our commercial team will be in touch.":"सुर्खेत कर्णाली एफसीसँग साझेदारी गर्ने आफ्नो रुचि दर्ता गर्नुहोस्। हाम्रो व्यावसायिक टोलीले तपाईंलाई सम्पर्क गर्नेछ।",
    "Company or organisation name":"कम्पनी वा संस्थाको नाम",
    "Contact person":"सम्पर्क व्यक्ति",
    "Contact number":"सम्पर्क नम्बर",
    "Country":"देश",
    "Nepal":"नेपाल",
    "Australia":"अस्ट्रेलिया",
    "United Kingdom":"बेलायत",
    "United States":"संयुक्त राज्य अमेरिका",
    "Canada":"क्यानडा",
    "New Zealand":"न्युजिल्यान्ड",
    "Japan":"जापान",
    "South Korea":"दक्षिण कोरिया",
    "Qatar":"कतार",
    "United Arab Emirates":"संयुक्त अरब इमिरेट्स",
    "Saudi Arabia":"साउदी अरब",
    "Kuwait":"कुवेत",
    "Malaysia":"मलेसिया",
    "Hong Kong":"हङकङ",
    "India":"भारत",
    "Other country":"अन्य देश",
    "Industry (optional)":"उद्योग (ऐच्छिक)",
    "Partnership interest":"साझेदारीको रुचि",
    "Title Sponsor":"मुख्य प्रायोजक",
    "Co-Sponsor":"सह प्रायोजक",
    "Premium Sponsor":"प्रिमियम प्रायोजक",
    "Official Sponsor":"आधिकारिक प्रायोजक",
    "Associate Sponsor":"सहयोगी प्रायोजक",
    "Not sure yet":"अहिले निश्चित छैन",
    "Indicative budget":"अनुमानित बजेट",
    "To be discussed":"छलफल गरेर तय गर्ने",
    "Up to NPR 5 lakh":"रु. ५ लाखसम्म",
    "NPR 5–15 lakh":"रु. ५–१५ लाख",
    "NPR 15–30 lakh":"रु. १५–३० लाख",
    "Above NPR 30 lakh":"रु. ३० लाखभन्दा माथि",
    "Up to AUD 5,000":"AUD ५,००० सम्म",
    "AUD 5,000–10,000":"AUD ५,०००–१०,०००",
    "AUD 10,000–20,000":"AUD १०,०००–२०,०००",
    "Above AUD 20,000":"AUD २०,००० भन्दा माथि",
    "Up to USD 3,000":"USD ३,००० सम्म",
    "USD 3,000–7,000":"USD ३,०००–७,०००",
    "USD 7,000–15,000":"USD ७,०००–१५,०००",
    "Above USD 15,000":"USD १५,००० भन्दा माथि",
    "Tell us about your partnership objectives (optional)":"आफ्नो साझेदारीका उद्देश्यबारे बताउनुहोस् (ऐच्छिक)",
    "Please send me the partnership prospectus.":"कृपया मलाई साझेदारी प्रोस्पेक्टस पठाउनुहोस्।",
    "I agree to be contacted about partnership opportunities.":"साझेदारीका अवसरबारे मलाई सम्पर्क गर्न म सहमत छु।",
    "Submit partnership enquiry":"साझेदारी सोधपुछ पठाउनुहोस्",
    "We use your details only to discuss partnership opportunities.":"हामी तपाईंको विवरण साझेदारीका अवसरबारे छलफल गर्न मात्र प्रयोग गर्छौं।",
    "Complete the spam check to send your enquiry.":"सोधपुछ पठाउन स्प्याम जाँच पूरा गर्नुहोस्।",
    "The spam check is unavailable. Refresh the page or contact us through the Contact page.":"स्प्याम जाँच उपलब्ध छैन। पृष्ठ रिफ्रेस गर्नुहोस् वा सम्पर्क पृष्ठमार्फत हामीलाई सम्पर्क गर्नुहोस्।",
    "This enquiry was submitted recently. If it is urgent, contact us through the Contact page.":"यो सोधपुछ हालै पठाइएको छ। अत्यावश्यक भए सम्पर्क पृष्ठमार्फत हामीलाई सम्पर्क गर्नुहोस्।",
    "Sending your enquiry…":"तपाईंको सोधपुछ पठाइँदै छ…",
    "Thank you. Your enquiry has been sent, and we have emailed you a confirmation.":"धन्यवाद। तपाईंको सोधपुछ पठाइयो, र हामीले तपाईंलाई पुष्टि इमेल पठाएका छौं।",
    "Thank you. Your enquiry has been sent. Our commercial team will be in touch.":"धन्यवाद। तपाईंको सोधपुछ पठाइयो। हाम्रो व्यावसायिक टोलीले तपाईंलाई सम्पर्क गर्नेछ।",
    "We couldn’t send your enquiry. Please try again or contact us through the Contact page.":"तपाईंको सोधपुछ पठाउन सकिएन। फेरि प्रयास गर्नुहोस् वा सम्पर्क पृष्ठमार्फत हामीलाई सम्पर्क गर्नुहोस्।",
    "Too many enquiries have been submitted recently. Please wait up to 10 minutes and try again.":"हालै धेरै सोधपुछ पठाइएका छन्। कृपया १० मिनेटसम्म पर्खेर फेरि प्रयास गर्नुहोस्।",
    "Partnership enquiry form":"साझेदारी सोधपुछ फारम",
    "When you submit the partnership enquiry form on the Become a Partner page, your company or organisation name, contact name, email address, contact number, country, industry, partnership interest, indicative budget, whether you asked for the prospectus and your message are emailed to club administration so our commercial team can follow up. We also send a confirmation email to the address you gave.":"साझेदार बन्नुहोस् पृष्ठको साझेदारी सोधपुछ फारम पठाउँदा तपाईंको कम्पनी वा संस्थाको नाम, सम्पर्क व्यक्तिको नाम, इमेल ठेगाना, सम्पर्क नम्बर, देश, उद्योग, साझेदारीको रुचि, अनुमानित बजेट, प्रोस्पेक्टस माग गर्नुभएको हो कि होइन र तपाईंको सन्देश क्लब प्रशासनलाई इमेलमार्फत पठाइन्छ, ताकि हाम्रो व्यावसायिक टोलीले तपाईंलाई सम्पर्क गर्न सकोस्। तपाईंले दिनुभएको ठेगानामा हामी पुष्टि इमेल पनि पठाउँछौं।",
    "The form uses the same Cloudflare Turnstile check and short-lived hashed identifiers as the contact form. Partnership enquiries are not stored in a database. We use them only to discuss partnership opportunities with you, and the emails are kept for up to two years after our last reply and are then deleted.":"यो फारमले सम्पर्क फारमले जस्तै Cloudflare Turnstile जाँच र छोटो समयका लागि राखिने ह्यास गरिएका पहिचानकर्ता प्रयोग गर्छ। साझेदारी सोधपुछहरू डाटाबेसमा भण्डारण गरिँदैनन्। हामी यिनलाई तपाईंसँग साझेदारीका अवसरबारे छलफल गर्न मात्र प्रयोग गर्छौं, र ती इमेलहरू हाम्रो अन्तिम जवाफपछि बढीमा दुई वर्षसम्म राखिन्छन् र त्यसपछि मेटाइन्छन्।",
    "Contact | Surkhet Karnali FC":"सम्पर्क | सुर्खेत कर्णाली एफसी",
    "Privacy | Surkhet Karnali FC":"गोपनीयता | सुर्खेत कर्णाली एफसी",
    "Legal & Terms | Surkhet Karnali FC":"कानुनी र सर्तहरू | सुर्खेत कर्णाली एफसी",
    "Privacy information for the Surkhet Karnali FC website.":"सुर्खेत कर्णाली एफसी वेबसाइटसम्बन्धी गोपनीयता जानकारी।",
    "How this website stores language preferences and handles basic hosting information.":"यो वेबसाइटले भाषा रोजाइ कसरी भण्डारण गर्छ र आधारभूत होस्टिङ जानकारी कसरी व्यवस्थापन गर्छ।",
    "Legal information and terms for using the Surkhet Karnali FC website.":"सुर्खेत कर्णाली एफसी वेबसाइट प्रयोगसम्बन्धी कानुनी जानकारी र सर्तहरू।",
    "Terms of use, ownership information and important website notices.":"प्रयोगका सर्त, स्वामित्व जानकारी र महत्त्वपूर्ण वेबसाइट सूचनाहरू।",
    "Official home of Surkhet Karnali FC, The Snow Leopards. Karnali ko shaan, Surkhet ko pahichaan. Football from Surkhet, Karnali Province, Nepal.":"सुर्खेत कर्णाली एफसीको आधिकारिक गृहपृष्ठ। स्नो लेपर्ड्सको क्लब। सुर्खेत, कर्णाली प्रदेश, नेपालबाट फुटबल।",
    "Meet Surkhet Karnali FC, a football club with a home in Surkhet, Karnali Province, Nepal. Our identity, values and the Snow Leopards.":"सुर्खेत कर्णाली एफसीलाई चिनौँ—सुर्खेत, कर्णाली प्रदेश, नेपालको फुटबल क्लब। हाम्रो पहिचान, मूल्य र स्नो लेपर्ड्स।",
    "Fixtures, results and matchday information for Surkhet Karnali FC, The Snow Leopards.":"सुर्खेत कर्णाली एफसी, स्नो लेपर्ड्सका खेल तालिका, नतिजा र खेल-दिवस जानकारी।",
    "The home and away shirts of Surkhet Karnali FC. Forest green and ivory kits inspired by Surkhet and Karnali.":"सुर्खेत कर्णाली एफसीका घरेलु र अवे जर्सी। सुर्खेत र कर्णालीबाट प्रेरित वन-हरियो र आइभोरी डिजाइन।",
    "Join the Snow Leopards family. Supporter membership, club updates, member offers and matchday access.":"स्नो लेपर्ड्स परिवारमा सामेल हुनुहोस्। समर्थक सदस्यता, क्लब अपडेट, सदस्य अफर र खेल-दिवस पहुँच।",
    "Youth football, coaching and pathways for the next generation of players across Surkhet and Karnali.":"सुर्खेत र कर्णालीभरिका आगामी पुस्ताका खेलाडीका लागि युवा फुटबल, प्रशिक्षण र अघि बढ्ने बाटो।",
    "Latest news and stories from inside the den at Surkhet Karnali FC.":"सुर्खेत कर्णाली एफसीबाट ताजा समाचार र कथाहरू।",
    "Partner with Surkhet Karnali FC and grow with the Snow Leopards. Sponsorship and community partnership opportunities.":"सुर्खेत कर्णाली एफसीसँग साझेदारी गरी स्नो लेपर्ड्ससँगै बढ्नुहोस्। प्रायोजन र सामुदायिक साझेदारीका अवसरहरू।",
    "Meet the owners of Surkhet Karnali FC: a team from Nepal and Australia bringing business, technology, real estate and industrial leadership to the club.":"सुर्खेत कर्णाली एफसीका संचालकहरूलाई भेट्नुहोस्: व्यवसाय, प्रविधि, घरजग्गा र औद्योगिक नेतृत्वको अनुभव क्लबमा ल्याउने नेपाल र अस्ट्रेलियाको टोली।",
    "The roots and the journey of Surkhet Karnali FC, from Surkhet to the wider Karnali Province.":"सुर्खेतदेखि विस्तृत कर्णाली प्रदेशसम्मको सुर्खेत कर्णाली एफसीको जरा र यात्रा।",
    "Get in touch with Surkhet Karnali FC for supporters, partners, academy and media enquiries.":"समर्थक, साझेदार, एकेडेमी र मिडिया सोधपुछका लागि सुर्खेत कर्णाली एफसीसँग सम्पर्क गर्नुहोस्।",
    // Club page: vision, mission, values, pillars, promise
    "Surkhet Karnali FC, The Snow Leopards: our vision, mission, core values and strategic pillars for building a professional football institution in Surkhet, Karnali Province, Nepal.":"सुर्खेत कर्णाली एफसी, स्नो लेपर्ड्स: सुर्खेत, कर्णाली प्रदेश, नेपालमा व्यावसायिक फुटबल संस्था निर्माण गर्ने हाम्रो दृष्टि, ध्येय, मूल मूल्य र रणनीतिक स्तम्भहरू।",
    "Who we are":"हामी को हौं",
    "More than a":"फुटबल क्लबभन्दा",
    "football club.":"धेरै बढी।",
    "Our identity. Our purpose. Our future.":"हाम्रो पहिचान। हाम्रो उद्देश्य। हाम्रो भविष्य।",
    "Surkhet Karnali FC represents the pride, passion and ambition of Karnali. We are building more than a football team — we are building a professional football institution that connects communities, develops talent and inspires future generations.":"सुर्खेत कर्णाली एफसी कर्णालीको गौरव, जोश र महत्वाकांक्षाको प्रतिनिधित्व गर्छ। हामी फुटबल टोलीभन्दा धेरै बढी निर्माण गर्दैछौं — समुदायलाई जोड्ने, प्रतिभा विकास गर्ने र भावी पुस्तालाई प्रेरित गर्ने एउटा व्यावसायिक फुटबल संस्था।",
    "Official club slogan":"क्लबको आधिकारिक नारा",
    "Where we are going":"हामी कहाँ जाँदैछौं",
    "Our vision":"हाम्रो दृष्टि",
    "To become one of Nepal's most respected, competitive and sustainable professional football clubs, representing the pride of Karnali, inspiring future generations and earning recognition on the national and international stage.":"कर्णालीको गौरवको प्रतिनिधित्व गर्दै, भावी पुस्तालाई प्रेरित गर्दै र राष्ट्रिय तथा अन्तर्राष्ट्रिय मञ्चमा पहिचान कमाउँदै नेपालका सबैभन्दा सम्मानित, प्रतिस्पर्धी र दिगो व्यावसायिक फुटबल क्लबमध्ये एक बन्ने।",
    "How we will get there":"हामी त्यहाँ कसरी पुग्नेछौं",
    "Our mission":"हाम्रो ध्येय",
    "To build a professional football institution that develops exceptional talent, competes with ambition, connects communities and creates lasting opportunities through football.":"असाधारण प्रतिभा विकास गर्ने, महत्वाकांक्षासहित प्रतिस्पर्धा गर्ने, समुदायलाई जोड्ने र फुटबलमार्फत दीर्घकालीन अवसर सिर्जना गर्ने एउटा व्यावसायिक फुटबल संस्था निर्माण गर्ने।",
    "Our commitments":"हाम्रा प्रतिबद्धताहरू",
    "Build a competitive and professionally managed football club.":"प्रतिस्पर्धी र व्यावसायिक रूपमा व्यवस्थित फुटबल क्लब निर्माण गर्ने।",
    "Discover and develop emerging football talent, particularly from Karnali.":"उदीयमान फुटबल प्रतिभा, विशेष गरी कर्णालीका प्रतिभा, पहिचान र विकास गर्ने।",
    "Create pathways for young players to pursue professional football.":"युवा खेलाडीहरूका लागि व्यावसायिक फुटबलतर्फ अघि बढ्ने मार्ग सिर्जना गर्ने।",
    "Connect the people of Karnali across Nepal and around the world.":"नेपालभर र विश्वभरका कर्णालीवासीलाई एकआपसमा जोड्ने।",
    "Establish meaningful partnerships with businesses and communities.":"व्यवसाय र समुदायहरूसँग अर्थपूर्ण साझेदारी स्थापना गर्ने।",
    "Build a financially sustainable institution through innovation, responsible management and commercial excellence.":"नवप्रवर्तन, जिम्मेवार व्यवस्थापन र व्यावसायिक उत्कृष्टतामार्फत आर्थिक रूपमा दिगो संस्था निर्माण गर्ने।",
    "What we stand for":"हामी केका पक्षमा उभिन्छौं",
    "Our core":"हाम्रा मूल",
    "values.":"मूल्यहरू।",
    "Eight principles that shape how we play, how we lead and how we treat the people around us.":"हामी कसरी खेल्छौं, कसरी नेतृत्व गर्छौं र वरपरका मानिसलाई कस्तो व्यवहार गर्छौं भन्ने कुरा निर्धारण गर्ने आठ सिद्धान्त।",
    "Pride & Identity":"गौरव र पहिचान",
    "We proudly represent Surkhet and Karnali. Our heritage, culture and people are at the heart of everything we do.":"हामी गर्वका साथ सुर्खेत र कर्णालीको प्रतिनिधित्व गर्छौं। हाम्रो सम्पदा, संस्कृति र जनता हाम्रो हरेक कामको केन्द्रमा छन्।",
    "Courage & Resilience":"साहस र दृढता",
    "Inspired by the Snow Leopard, we face every challenge with courage, determination and an unwavering commitment to progress.":"हिउँ चितुवाबाट प्रेरित भएर हामी हरेक चुनौतीको सामना साहस, दृढ संकल्प र प्रगतिप्रतिको अटल प्रतिबद्धताका साथ गर्छौं।",
    "Excellence":"उत्कृष्टता",
    "We pursue the highest standards in football performance, player development, management and professionalism.":"हामी फुटबल प्रदर्शन, खेलाडी विकास, व्यवस्थापन र व्यावसायिकतामा उच्चतम स्तर हासिल गर्न प्रयासरत छौं।",
    "Unity & Community":"एकता र समुदाय",
    "We believe football has the power to unite people across generations, cultures and borders. Our supporters are an essential part of our journey.":"फुटबलमा पुस्ता, संस्कृति र सीमाभन्दा पर मानिसहरूलाई एकताबद्ध गर्ने शक्ति छ भन्ने हामी विश्वास गर्छौं। हाम्रा समर्थकहरू हाम्रो यात्राका अभिन्न अंग हुन्।",
    "Integrity & Respect":"इमानदारी र सम्मान",
    "We uphold honesty, accountability, fairness and respect in every decision, relationship and competition.":"हामी हरेक निर्णय, सम्बन्ध र प्रतिस्पर्धामा इमानदारी, जवाफदेहिता, निष्पक्षता र सम्मान कायम राख्छौं।",
    "Development & Opportunity":"विकास र अवसर",
    "We believe talent deserves opportunity, regardless of geographical location or background. We are committed to helping the next generation realise its potential.":"भौगोलिक स्थान वा पृष्ठभूमि जेसुकै होस्, प्रतिभाले अवसर पाउनुपर्छ भन्ने हामी विश्वास गर्छौं। नयाँ पुस्तालाई आफ्नो क्षमता साकार पार्न सहयोग गर्न हामी प्रतिबद्ध छौं।",
    "Innovation & Ambition":"नवप्रवर्तन र महत्वाकांक्षा",
    "We embrace technology, modern football intelligence and forward-thinking management to continuously improve and compete at the highest possible level.":"निरन्तर सुधार गर्न र सम्भव भएसम्मको उच्चतम स्तरमा प्रतिस्पर्धा गर्न हामी प्रविधि, आधुनिक फुटबल ज्ञान र अग्रगामी व्यवस्थापनलाई अँगाल्छौं।",
    "Sustainability":"दिगोपन",
    "We are building a club for generations, not just seasons. Responsible financial management and long-term development guide our decisions.":"हामी सिजनका लागि मात्र होइन, पुस्तौंका लागि क्लब निर्माण गर्दैछौं। जिम्मेवार आर्थिक व्यवस्थापन र दीर्घकालीन विकासले हाम्रा निर्णयलाई मार्गदर्शन गर्छन्।",
    "Our strategic pillars":"हाम्रा रणनीतिक स्तम्भहरू",
    "Building":"हाम्रो भविष्य",
    "our future.":"निर्माण गर्दै।",
    "Six long-term ambitions that will guide the club as it grows. They are the priorities we are working towards, not achievements we claim today.":"क्लब बढ्दै जाँदा यसलाई मार्गदर्शन गर्ने छवटा दीर्घकालीन महत्वाकांक्षा। यी हामी आज दाबी गर्ने उपलब्धि होइनन्, हामीले पूरा गर्न काम गरिरहेका प्राथमिकता हुन्।",
    "Long-term ambition":"दीर्घकालीन लक्ष्य",
    "Football Excellence":"फुटबल उत्कृष्टता",
    "Building competitive squads, professional coaching structures and high-performance football environments.":"प्रतिस्पर्धी टोली, व्यावसायिक प्रशिक्षण संरचना र उच्च प्रदर्शनयुक्त फुटबल वातावरण निर्माण गर्ने।",
    "Youth Development":"युवा विकास",
    "Identifying regional talent and developing pathways towards professional football.":"क्षेत्रीय प्रतिभा पहिचान गर्ने र व्यावसायिक फुटबलतर्फका मार्ग विकास गर्ने।",
    "Commercial Growth":"व्यावसायिक वृद्धि",
    "Building sustainable revenue through sponsorships, merchandise, partnerships and commercial innovation.":"प्रायोजन, मर्चेन्डाइज, साझेदारी र व्यावसायिक नवप्रवर्तनमार्फत दिगो आम्दानी निर्माण गर्ने।",
    "Community Impact":"सामुदायिक प्रभाव",
    "Supporting grassroots football, regional engagement and meaningful community initiatives.":"आधारभूत तहको फुटबल, क्षेत्रीय सहभागिता र अर्थपूर्ण सामुदायिक पहललाई सहयोग गर्ने।",
    "Digital & Football Intelligence":"डिजिटल र फुटबल विश्लेषण",
    "Embracing technology, data-driven decision-making, modern recruitment and performance analysis.":"प्रविधि, तथ्यांकमा आधारित निर्णय, आधुनिक खेलाडी छनोट र प्रदर्शन विश्लेषणलाई अँगाल्ने।",
    "Global Karnali":"विश्वव्यापी कर्णाली",
    "Connecting supporters, businesses and Nepalese communities across the world with the club.":"विश्वभरका समर्थक, व्यवसाय र नेपाली समुदायलाई क्लबसँग जोड्ने।",
    "A commitment to Karnali":"कर्णालीप्रतिको प्रतिबद्धता",
    "Our promise":"हाम्रो वाचा",
    "To our players, supporters, partners and the people of Karnali, we promise to represent our region with pride, compete with courage and build a football club that future generations can proudly call their own.":"हाम्रा खेलाडी, समर्थक, साझेदार र कर्णालीका जनतालाई हामी वाचा गर्छौं: हामी गर्वका साथ आफ्नो क्षेत्रको प्रतिनिधित्व गर्नेछौं, साहसका साथ प्रतिस्पर्धा गर्नेछौं र भावी पुस्ताले गर्वसाथ आफ्नो भन्न सक्ने फुटबल क्लब निर्माण गर्नेछौं।",
    "Rooted in Karnali.":"कर्णालीमा जरा।",
    "Driven by ambition.":"महत्वाकांक्षाले प्रेरित।",
    "United by football.":"फुटबलले एकताबद्ध।",
  };

  const TAG = "कर्णालीको शान · सुर्खेतको पहिचान";

  // 1. Nepali script beside the English tagline in the top bar (always shown)
  const top = document.querySelector(".topline");
  if (top && !top.querySelector('[lang="ne"]')) {
    const sep = document.createElement("span");
    sep.setAttribute("aria-hidden", "true");
    sep.textContent = " · ";
    const neTag = document.createElement("span");
    neTag.lang = "ne";
    neTag.textContent = TAG;
    top.append(sep, neTag);
  }

  // 2. Styles + Devanagari font
  // The font is hosted on this site (SIL Open Font License, see fonts/OFL.txt)
  // so visitors' browsers never contact Google Fonts.
  const font = document.createElement("style");
  font.textContent = [
    ["devanagari", "U+0900-097F, U+1CD0-1CF4, U+1CF7-1CF9, U+200C-200D, U+20A8, U+20B9, U+20F0, U+25CC, U+A830-A839, U+A8E0-A8FF, U+11B00-11B0A"],
    ["latin-ext", "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF"],
    ["latin", "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD"],
  ].map(([subset, range]) => `@font-face{font-family:'Noto Sans Devanagari';font-style:normal;font-weight:400 800;font-display:swap;src:url(/fonts/noto-sans-devanagari-${subset}.woff2) format('woff2');unicode-range:${range}}`).join("");
  document.head.appendChild(font);
  const st = document.createElement("style");
  st.textContent = `
    body{position:relative}
    .skip-link{position:fixed;left:10px;top:-90px;z-index:10001;padding:10px 12px;background:#000831;color:#e8eaf4;border:1px solid #412777;text-decoration:none;font-size:12px;font-weight:700;border-radius:6px;transition:top .2s ease}
    .skip-link:focus{top:10px}
    .footbrand img{width:70px;height:70px;object-fit:contain}
    #contact .contact-detail{margin:18px 0 2px;font-size:12px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#464b65}
    #contact .contact-detail+p a{display:inline-block;max-width:100%;color:#620ace;font-size:14px;font-weight:700;overflow-wrap:anywhere}
    #contact .contact-action{display:inline-flex!important;width:100%;max-width:220px;min-height:46px;align-items:center;justify-content:center;text-align:center;background:#c39aff!important;color:#030d39!important;border:2px solid #c39aff!important;font-weight:900;box-shadow:0 4px 16px rgba(195,154,255,.2)}
    #contact .contact-action:hover,#contact .contact-action:focus-visible{background:#c8b1fa!important;border-color:#c8b1fa!important;color:#020518!important}
    @media(max-width:420px){#contact .card{padding:24px 20px}#contact .contact-action{max-width:none}}
    .sr-only{position:absolute!important;width:1px!important;height:1px!important;padding:0!important;margin:-1px!important;overflow:hidden!important;clip:rect(0,0,0,0)!important;white-space:nowrap!important;border:0!important}
    body:after{content:"";position:fixed;inset:0;z-index:30;pointer-events:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240' viewBox='0 0 240 240'%3E%3Cg fill='%23d6b86b' fill-opacity='.24'%3E%3Cellipse cx='35' cy='30' rx='17' ry='10' transform='rotate(-14 35 30)'/%3E%3Cellipse cx='104' cy='35' rx='14' ry='9' transform='rotate(20 104 35)'/%3E%3Cellipse cx='182' cy='44' rx='16' ry='10' transform='rotate(-24 182 44)'/%3E%3Cellipse cx='60' cy='104' rx='20' ry='12' transform='rotate(16 60 104)'/%3E%3Cellipse cx='142' cy='108' rx='14' ry='9' transform='rotate(-18 142 108)'/%3E%3Cellipse cx='205' cy='118' rx='13' ry='8' transform='rotate(22 205 118)'/%3E%3Cellipse cx='30' cy='176' rx='14' ry='9' transform='rotate(-20 30 176)'/%3E%3Cellipse cx='100' cy='186' rx='18' ry='11' transform='rotate(10 100 186)'/%3E%3Cellipse cx='176' cy='190' rx='14' ry='9' transform='rotate(-16 176 190)'/%3E%3C/g%3E%3Cg fill='%2308a65f' fill-opacity='.22'%3E%3Cellipse cx='35' cy='30' rx='8' ry='5' transform='rotate(-14 35 30)'/%3E%3Cellipse cx='104' cy='35' rx='7' ry='4' transform='rotate(20 104 35)'/%3E%3Cellipse cx='182' cy='44' rx='8' ry='5' transform='rotate(-24 182 44)'/%3E%3Cellipse cx='60' cy='104' rx='9' ry='5' transform='rotate(16 60 104)'/%3E%3Cellipse cx='142' cy='108' rx='7' ry='4' transform='rotate(-18 142 108)'/%3E%3Cellipse cx='205' cy='118' rx='6' ry='4' transform='rotate(22 205 118)'/%3E%3Cellipse cx='30' cy='176' rx='7' ry='4' transform='rotate(-20 30 176)'/%3E%3Cellipse cx='100' cy='186' rx='8' ry='5' transform='rotate(10 100 186)'/%3E%3Cellipse cx='176' cy='190' rx='7' ry='4' transform='rotate(-16 176 190)'/%3E%3C/g%3E%3C/svg%3E");background-size:240px 240px;opacity:.42;mix-blend-mode:soft-light}
    main>section{position:relative;overflow:hidden}
    main>section:before{content:"";position:absolute;inset:0;z-index:0;pointer-events:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240' viewBox='0 0 240 240'%3E%3Cg fill='%23d6b86b' fill-opacity='.18'%3E%3Cellipse cx='35' cy='30' rx='17' ry='10' transform='rotate(-14 35 30)'/%3E%3Cellipse cx='104' cy='35' rx='14' ry='9' transform='rotate(20 104 35)'/%3E%3Cellipse cx='182' cy='44' rx='16' ry='10' transform='rotate(-24 182 44)'/%3E%3Cellipse cx='60' cy='104' rx='20' ry='12' transform='rotate(16 60 104)'/%3E%3Cellipse cx='142' cy='108' rx='14' ry='9' transform='rotate(-18 142 108)'/%3E%3Cellipse cx='205' cy='118' rx='13' ry='8' transform='rotate(22 205 118)'/%3E%3Cellipse cx='30' cy='176' rx='14' ry='9' transform='rotate(-20 30 176)'/%3E%3Cellipse cx='100' cy='186' rx='18' ry='11' transform='rotate(10 100 186)'/%3E%3Cellipse cx='176' cy='190' rx='14' ry='9' transform='rotate(-16 176 190)'/%3E%3C/g%3E%3Cg fill='%2308a65f' fill-opacity='.16'%3E%3Cellipse cx='35' cy='30' rx='8' ry='5' transform='rotate(-14 35 30)'/%3E%3Cellipse cx='104' cy='35' rx='7' ry='4' transform='rotate(20 104 35)'/%3E%3Cellipse cx='182' cy='44' rx='8' ry='5' transform='rotate(-24 182 44)'/%3E%3Cellipse cx='60' cy='104' rx='9' ry='5' transform='rotate(16 60 104)'/%3E%3Cellipse cx='142' cy='108' rx='7' ry='4' transform='rotate(-18 142 108)'/%3E%3Cellipse cx='205' cy='118' rx='6' ry='4' transform='rotate(22 205 118)'/%3E%3Cellipse cx='30' cy='176' rx='7' ry='4' transform='rotate(-20 30 176)'/%3E%3Cellipse cx='100' cy='186' rx='8' ry='5' transform='rotate(10 100 186)'/%3E%3Cellipse cx='176' cy='190' rx='7' ry='4' transform='rotate(-16 176 190)'/%3E%3C/g%3E%3C/svg%3E");background-size:240px 240px;opacity:.5;mix-blend-mode:soft-light}
    main>section>*{position:relative;z-index:1}
    @media(max-width:900px){body:after{opacity:.34;background-size:190px 190px}main>section:before{opacity:.42;background-size:190px 190px}}
    @media(max-width:1240px){.menu{display:block}.navcta{display:none}.links{display:none;position:absolute;top:82px;left:0;right:0;background:#030d39;padding:22px;flex-direction:column;align-items:flex-start;border-bottom:1px solid var(--line)}.links.open{display:flex}}
    @media(max-width:600px){
      .nav{width:calc(100% - 30px);min-width:0;gap:6px}
      .nav>.brand{flex:1 1 auto;min-width:0;overflow:hidden}
      .brand>span{min-width:0;overflow:hidden}
      .brand strong,.brand small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .nav>.lang,.nav>.menu{flex:0 0 auto;white-space:nowrap}
      .nav>.lang{padding:8px 9px;font-size:11px}
      .nav>.menu{padding:8px 9px;font-size:11px}
      .links{left:0;right:0;width:100%}
    }
    @media(max-width:359px){
      .nav>.brand{gap:7px}
      .nav>.brand img{width:36px;height:36px}
      .brand strong{letter-spacing:.02em;line-height:1.3;white-space:normal;display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden}
      .brand small{letter-spacing:.08em}
    }
    .cookie-settings{min-height:44px;padding:10px 18px;background:transparent;color:var(--lavender,#c39aff);border:1px solid var(--lavender,#c39aff);border-radius:8px;font:inherit;font-weight:800;cursor:pointer}
    .cookie-settings:hover{background:var(--lavender,#c39aff);color:#0d122c}
    @media(pointer:coarse){
      .footlinks{gap:0!important}
      .footlinks a{padding:5px 0}
      .kv-credit a{padding:7px 0}
    }
    .lang{background:transparent;color:var(--lavender);border:1px solid var(--lavender);padding:9px 14px;font:inherit;font-size:11px;font-weight:900;letter-spacing:.08em;cursor:pointer;transition:.2s}
    .lang:hover{background:var(--lavender);color:#0d122c}
    .ticker{position:relative}
    .ticker.paused .tk{animation-play-state:paused!important}
    .ticker-pause{display:block;margin:10px auto 0;background:#1d276b;color:#d6d9e8;border:1px solid #1e2651;padding:7px 12px;font:inherit;font-size:12px;font-weight:700;cursor:pointer}
    .ticker-pause:hover{background:#070f38}
    :where(.label,.topline,.mobile-cta,.copyright,.hero-meta small,footer small){font-size:12px}
    html[lang="ne"] body{font-family:'Noto Sans Devanagari','Nirmala UI',Mangal,sans-serif;font-weight:500;text-rendering:optimizeLegibility}
    html[lang="ne"] *{letter-spacing:normal!important;text-transform:none!important}
    html[lang="ne"] :where(p,li,a,button,small,.label,.sub,.topline,.mobile-cta){font-size:max(1em,14px)!important;font-weight:550;line-height:1.65}
    html[lang="ne"] h1,html[lang="ne"] h2,html[lang="ne"] h3,html[lang="ne"] .title{line-height:1.25!important;font-weight:700;text-shadow:0 1px 1px rgba(0,0,0,.35)}
    html[lang="ne"] p,html[lang="ne"] li,html[lang="ne"] a,html[lang="ne"] .sub{line-height:1.6}
    html[lang="ne"] .foot h2{text-shadow:none;line-height:inherit!important}
    html[lang="ne"] .hero h1{font-size:clamp(46px,7vw,92px)}
    body.is-nav-delay main{opacity:.18;transition:opacity .25s ease}
    .links a.nav-partner{color:#ffc369;border:1px solid #ffc36999;padding:7px 11px;line-height:1.2}
    .links a.nav-partner:hover,.links a.nav-partner[aria-current=page]{color:#030d39;background:#ffc369}
    .links a.nav-partner:after{display:none}
    .nav-delay-layer{position:fixed;inset:0;z-index:9999;pointer-events:none;opacity:0;transition:opacity .28s ease;background:radial-gradient(circle at 30% 20%,rgba(255,195,105,.18),transparent 45%),radial-gradient(circle at 70% 80%,rgba(142,40,255,.2),transparent 48%),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='240' viewBox='0 0 240 240'%3E%3Cg fill='%23d6b86b' fill-opacity='.34'%3E%3Cellipse cx='35' cy='30' rx='17' ry='10' transform='rotate(-14 35 30)'/%3E%3Cellipse cx='104' cy='35' rx='14' ry='9' transform='rotate(20 104 35)'/%3E%3Cellipse cx='182' cy='44' rx='16' ry='10' transform='rotate(-24 182 44)'/%3E%3Cellipse cx='60' cy='104' rx='20' ry='12' transform='rotate(16 60 104)'/%3E%3Cellipse cx='142' cy='108' rx='14' ry='9' transform='rotate(-18 142 108)'/%3E%3Cellipse cx='205' cy='118' rx='13' ry='8' transform='rotate(22 205 118)'/%3E%3Cellipse cx='30' cy='176' rx='14' ry='9' transform='rotate(-20 30 176)'/%3E%3Cellipse cx='100' cy='186' rx='18' ry='11' transform='rotate(10 100 186)'/%3E%3Cellipse cx='176' cy='190' rx='14' ry='9' transform='rotate(-16 176 190)'/%3E%3C/g%3E%3Cg fill='%2308a65f' fill-opacity='.28'%3E%3Cellipse cx='35' cy='30' rx='8' ry='5' transform='rotate(-14 35 30)'/%3E%3Cellipse cx='104' cy='35' rx='7' ry='4' transform='rotate(20 104 35)'/%3E%3Cellipse cx='182' cy='44' rx='8' ry='5' transform='rotate(-24 182 44)'/%3E%3Cellipse cx='60' cy='104' rx='9' ry='5' transform='rotate(16 60 104)'/%3E%3Cellipse cx='142' cy='108' rx='7' ry='4' transform='rotate(-18 142 108)'/%3E%3Cellipse cx='205' cy='118' rx='6' ry='4' transform='rotate(22 205 118)'/%3E%3Cellipse cx='30' cy='176' rx='7' ry='4' transform='rotate(-20 30 176)'/%3E%3Cellipse cx='100' cy='186' rx='8' ry='5' transform='rotate(10 100 186)'/%3E%3Cellipse cx='176' cy='190' rx='7' ry='4' transform='rotate(-16 176 190)'/%3E%3C/g%3E%3C/svg%3E");background-size:240px 240px}
    body.is-nav-delay .nav-delay-layer{opacity:.9}
  `;
  document.head.appendChild(st);

  const prunePausedLinks = () => {
    document.querySelectorAll("a[href]").forEach((a) => {
      try {
        const url = new URL(a.getAttribute("href"), location.href);
        const file = (url.pathname.split("/").pop() || "").toLowerCase();
        if (!PAUSED_PAGES.has(file)) return;
        const holder = a.parentElement;
        if (holder && holder.children.length === 1 && holder.textContent.trim() === a.textContent.trim()) holder.remove();
        else a.remove();
      } catch (e) {}
    });
  };
  prunePausedLinks();

  // Contact details are stored reversed in data-r-href / data-r-text so that
  // spam bots reading the raw HTML don't harvest them. Restore them for visitors.
  const unreverse = (s) => [...s].reverse().join("");
  document.querySelectorAll("[data-r-href]").forEach((a) => {
    a.setAttribute("href", unreverse(a.dataset.rHref));
    if (a.dataset.rText) a.textContent = unreverse(a.dataset.rText);
    a.removeAttribute("data-r-href");
    a.removeAttribute("data-r-text");
  });

  // Screen-reader copy of the scrolling ticker. The page script repeats the
  // slogans 4 times inside .tk for the animation, so list each slogan once.
  // Built before step 3 so each slogan gets translated with the rest of the page.
  {
    const tickerEl = document.querySelector(".ticker");
    const track = tickerEl?.querySelector(".tk");
    if (track && !tickerEl.querySelector(".ticker-static")) {
      const phrases = [...new Set([...track.querySelectorAll("span")].map((s) => s.textContent.trim()).filter(Boolean))];
      const staticCopy = document.createElement("span");
      staticCopy.className = "sr-only ticker-static";
      phrases.forEach((text, i) => {
        const part = document.createElement("span");
        part.textContent = text;
        staticCopy.append(part);
        if (i < phrases.length - 1) staticCopy.append(document.createTextNode(", "));
      });
      tickerEl.prepend(staticCopy);
    }
  }

  // 3. Collect every text node we can translate
  const items = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode(n) {
      const p = n.parentElement;
      if (!p || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(p.tagName)) return NodeFilter.FILTER_REJECT;
      return NE[n.nodeValue.trim()] ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
    }
  });
  while (walker.nextNode()) items.push({ node: walker.currentNode, orig: walker.currentNode.nodeValue });

  // 4. Toggle button, placed next to the menu button
  const btn = document.createElement("button");
  btn.className = "lang";
  btn.type = "button";
  const menu = document.getElementById("menu");
  if (menu) menu.parentNode.insertBefore(btn, menu);
  else document.querySelector(".nav")?.appendChild(btn);

  const originalMeta = {
    title: document.title,
    description: document.querySelector('meta[name="description"]')?.getAttribute("content") || "",
    ogTitle: document.querySelector('meta[property="og:title"]')?.getAttribute("content") || "",
    ogDescription: document.querySelector('meta[property="og:description"]')?.getAttribute("content") || "",
  };

  const getMenuLabel = (isOpen, lang) => isOpen
    ? (lang === "ne" ? "बन्द ×" : "CLOSE ×")
    : (lang === "ne" ? "मेनु ☰" : "MENU ☰");
  window.__ksfcGetMenuLabel = (isOpen) => getMenuLabel(!!isOpen, document.documentElement.lang === "ne" ? "ne" : "en");
  const A11Y = {
    en: {
      skip: "Skip to content",
      openMenu: "Open menu",
      closeMenu: "Close menu",
      pauseTicker: "Pause ticker",
      resumeTicker: "Resume ticker",
      pauseLabel: "Pause",
      resumeLabel: "Resume",
      tickerRegion: "Club ticker"
    },
    ne: {
      skip: "मुख्य सामग्रीमा जानुहोस्",
      openMenu: "मेनु खोल्नुहोस्",
      closeMenu: "मेनु बन्द गर्नुहोस्",
      pauseTicker: "टिकर रोक्नुहोस्",
      resumeTicker: "टिकर चलाउनुहोस्",
      pauseLabel: "रोक्नुहोस्",
      resumeLabel: "चलाउनुहोस्",
      tickerRegion: "क्लब टिकर"
    }
  };

  const main = document.querySelector("main");
  if (main && !main.id) main.id = "main-content";
  let skipLink = document.querySelector(".skip-link");
  if (!skipLink && main) {
    skipLink = document.createElement("a");
    skipLink.className = "skip-link";
    skipLink.href = `#${main.id}`;
    document.body.insertBefore(skipLink, document.body.firstChild);
  }

  if (menu) {
    menu.setAttribute("aria-controls", "links");
  }

  const ticker = document.querySelector(".ticker");
  const tickerTrack = ticker?.querySelector(".tk");
  if (tickerTrack) tickerTrack.setAttribute("aria-hidden", "true");
  if (ticker) {
    ticker.setAttribute("role", "region");
    ticker.setAttribute("aria-live", "off");
  }
  let tickerPause = document.querySelector(".ticker-pause");
  if (ticker && !tickerPause) {
    tickerPause = document.createElement("button");
    tickerPause.type = "button";
    tickerPause.className = "ticker-pause";
    ticker.insertAdjacentElement("afterend", tickerPause);
    tickerPause.addEventListener("click", () => {
      ticker.classList.toggle("paused");
      const lang = document.documentElement.lang === "ne" ? "ne" : "en";
      const paused = ticker.classList.contains("paused");
      tickerPause.textContent = paused ? A11Y[lang].resumeLabel : A11Y[lang].pauseLabel;
      tickerPause.setAttribute("aria-label", paused ? A11Y[lang].resumeTicker : A11Y[lang].pauseTicker);
      tickerPause.setAttribute("aria-pressed", paused ? "true" : "false");
    });
  }

  const applyMenuA11y = (lang) => {
    if (!menu) return;
    const open = menu.getAttribute("aria-expanded") === "true";
    menu.setAttribute("aria-label", open ? A11Y[lang].closeMenu : A11Y[lang].openMenu);
  };

  const applyTickerA11y = (lang) => {
    if (!ticker) return;
    const paused = ticker.classList.contains("paused");
    ticker.setAttribute("aria-label", A11Y[lang].tickerRegion);
    if (!tickerPause) return;
    tickerPause.textContent = paused ? A11Y[lang].resumeLabel : A11Y[lang].pauseLabel;
    tickerPause.setAttribute("aria-label", paused ? A11Y[lang].resumeTicker : A11Y[lang].pauseTicker);
    tickerPause.setAttribute("aria-pressed", paused ? "true" : "false");
  };

  function apply(lang) {
    items.forEach(({ node, orig }) => {
      node.nodeValue = lang === "ne" ? orig.replace(orig.trim(), NE[orig.trim()]) : orig;
    });
    document.documentElement.lang = lang;
    // Pages with both languages written out (news articles) show the block for the current language.
    document.querySelectorAll("[data-lang-only]").forEach((el) => { el.hidden = el.dataset.langOnly !== lang; });
    document.querySelectorAll("img[data-alt-ne]").forEach((img) => {
      if (img.dataset.altEn === undefined) img.dataset.altEn = img.alt;
      img.alt = lang === "ne" ? img.dataset.altNe : img.dataset.altEn;
    });
    const pageNe = (name) => document.querySelector(`meta[name="${name}"]`)?.getAttribute("content") || "";
    document.title = lang === "ne" ? NE[originalMeta.title] || pageNe("ksfc-title-ne") || originalMeta.title : originalMeta.title;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.setAttribute("content", lang === "ne" ? NE[originalMeta.description] || pageNe("ksfc-description-ne") || originalMeta.description : originalMeta.description);
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute("content", lang === "ne" && NE[originalMeta.ogTitle] ? NE[originalMeta.ogTitle] : originalMeta.ogTitle);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute("content", lang === "ne" && NE[originalMeta.ogDescription] ? NE[originalMeta.ogDescription] : originalMeta.ogDescription);
    btn.textContent = lang === "ne" ? "English" : "नेपाली";
    btn.lang = lang === "ne" ? "en" : "ne";
    btn.setAttribute("aria-label", lang === "ne" ? "Switch to English" : "नेपालीमा बदल्नुहोस्");
    if (menu) menu.textContent = getMenuLabel(menu.getAttribute("aria-expanded") === "true", lang);
    applyMenuA11y(lang);
    applyTickerA11y(lang);
    if (skipLink) skipLink.textContent = A11Y[lang].skip;
    document.dispatchEvent(new CustomEvent("ksfc:lang-applied", { detail: { lang } }));
    try { localStorage.setItem("ksfc-lang", lang); } catch (e) {}
  }

  btn.addEventListener("click", () => apply(document.documentElement.lang === "ne" ? "en" : "ne"));

  let start = "en";
  try { start = new URLSearchParams(location.search).get("lang") || localStorage.getItem("ksfc-lang") || "en"; } catch (e) {}
  apply(start === "ne" ? "ne" : "en");
  if (menu) menu.addEventListener("click", () => {
    const lang = document.documentElement.lang === "ne" ? "ne" : "en";
    setTimeout(() => applyMenuA11y(lang), 0);
  });

  const navLayer = document.createElement("div");
  navLayer.className = "nav-delay-layer";
  document.body.appendChild(navLayer);

  let navigating = false;
  const shouldDelayLink = (a, e) => {
    if (!a || navigating) return false;
    if (a.hasAttribute("download") || a.target === "_blank" || e.defaultPrevented) return false;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return false;
    const href = a.getAttribute("href") || "";
    if (!href || href.startsWith("#") || href.startsWith("mailto:") || href.startsWith("tel:") || href.startsWith("javascript:")) return false;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin) return false;
    // Files download without leaving the page, so the cover would never clear.
    if (/\.(ics|pdf|zip)$/i.test(url.pathname)) return false;
    if (url.pathname === location.pathname && url.search === location.search && url.hash) return false;
    return true;
  };

  document.addEventListener("click", (e) => {
    const a = e.target.closest("a");
    if (!shouldDelayLink(a, e)) return;
    e.preventDefault();
    navigating = true;
    document.body.classList.add("is-nav-delay");
    setTimeout(() => { location.href = a.href; }, NAV_DELAY_MS);
  });

  window.addEventListener("pageshow", (e) => {
    navigating = false;
    document.body.classList.remove("is-nav-delay");
  });
})();