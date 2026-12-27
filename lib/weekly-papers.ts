// Đề Writing của bộ Weekly Mock Test (UNICOACH Mock Test nn) — TÁCH RIÊNG khỏi kho luyện tập P01–P18
// và khỏi TASK1_BANK/TASK2_BANK, để đề thi tuần không lọt vào trang luyện tập của học viên.
// LMS gọi bằng mã đề "MTnn" (vd "MT01"); mỗi tuần thêm một mục vào WEEKLY_PAPERS.
import { TEST_PAPERS } from './writing-papers';
import { TASK1_BANK, TASK2_BANK, Task1Item, Task2Item } from './writing-tasks';

export interface ResolvedPaper {
  paper: { id: string; level: string; focus: string };
  t1: Task1Item;
  t2: Task2Item;
}

const WEEKLY_PAPERS: Record<string, { focus: string; t1: Task1Item; t2: Task2Item }> = {
  MT01: {
    focus: 'UNICOACH Mock Test 1 (18/10/2026): Task 1 bảng điện tái tạo; Task 2 AI thay giáo viên.',
    t1: {
      id: 'mt01-t1', category: 'environment', chartType: 'table',
      title: 'Tỷ trọng điện tái tạo ở bốn nước châu Âu (%)',
      instruction: 'The table below shows the share of electricity generated from renewable sources (wind, solar, hydroelectric and biomass) in four European countries between 2015 and 2025, with projections for 2030. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.',
      table: {
        headers: ['Country', '2015 (%)', '2020 (%)', '2025 (%)', '2030 (projected %)'],
        rows: [
          ['Denmark', 55.4, 65.2, 78.5, 88.0],
          ['Germany', 31.5, 45.3, 53.8, 65.0],
          ['Spain', 36.8, 44.0, 51.2, 60.0],
          ['United Kingdom', 24.6, 43.1, 48.7, 62.0],
        ],
      },
    },
    t2: {
      id: 'mt01-t2', category: 'education', type: 'discussion',
      prompt: 'Some people believe that artificial intelligence systems will soon replace human educators and university lecturers, providing a more personalised and cost-effective learning experience. Others argue that human interaction and mentorship remain irreplaceable. Discuss both these views and give your own opinion. Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.',
    },
  },
  MT02: {
    focus: 'UNICOACH Weekly 2 (25/10/2026): Task 1 bảng phương tiện đi làm; Task 2 học hai ngoại ngữ ở trường.',
    t1: {
      id: 'mt02-t1', category: 'transport', chartType: 'table',
      title: 'Phương tiện đi làm của người trưởng thành (%), 1995–2025',
      instruction: 'The table below shows the percentage of adults who used five different ways of travelling to work in one city in 1995, 2005, 2015 and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.',
      table: {
        headers: ['Method of travel', '1995 (%)', '2005 (%)', '2015 (%)', '2025 (%)'],
        rows: [
          ['Car', 52, 47, 41, 36],
          ['Bus', 21, 24, 27, 25],
          ['Train / metro', 18, 20, 18, 19],
          ['Bicycle', 4, 6, 11, 17],
          ['Walking', 5, 3, 3, 3],
        ],
      },
    },
    t2: {
      id: 'mt02-t2', category: 'education', type: 'discussion',
      prompt: 'Some people think that all children should learn at least two foreign languages at school, starting from primary level. Others believe that this takes time away from other important subjects. Discuss both these views and give your own opinion. Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.',
    },
  },
  MT03: {
    focus: "UNICOACH Weekly 3 (01/11/2026): Task 1 Percentage of hospitals using AI software to support imaging diagnosis; Task 2 opinion.",
    t1: {
      id: 'mt03-t1', category: 'weekly', chartType: 'table',
      title: "Percentage of hospitals using AI software to support imaging diagnosis",
      instruction: "The table below shows the percentage of hospitals in four countries that used AI software to support the diagnosis of medical images in 2015, 2020 and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.",
      table: {
        headers: ["Country", "2015", "2020", "2025"],
        rows: [
          ["Canada", "4%", "18%", "46%"],
          ["Japan", "6%", "22%", "58%"],
          ["Brazil", "1%", "9%", "31%"],
          ["Norway", "3%", "21%", "52%"],
        ],
      },
    },
    t2: {
      id: 'mt03-t2', category: 'weekly', type: "opinion",
      prompt: "Some people believe that museums and libraries should put all their collections online, so that physical visits will no longer be necessary. To what extent do you agree or disagree? Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.",
    },
  },
  MT04: {
    focus: "UNICOACH Weekly 4 (08/11/2026): Task 1 Average monthly temperature at four research stations (°C); Task 2 discussion.",
    t1: {
      id: 'mt04-t1', category: 'weekly', chartType: 'table',
      title: "Average monthly temperature at four research stations (°C)",
      instruction: "The table below shows the average temperature in January and July at four polar research stations. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.",
      table: {
        headers: ["Station", "January", "July"],
        rows: [
          ["Station Alpha (Antarctica, coast)", -2.0, -19.0],
          ["Station Beta (Antarctica, plateau)", -28.0, -60.0],
          ["Station Gamma (Greenland, summit)", -31.0, -12.0],
          ["Station Delta (Svalbard)", -14.0, 6.0],
        ],
      },
    },
    t2: {
      id: 'mt04-t2', category: 'weekly', type: "discussion",
      prompt: "Some people think that scientific expeditions to remote places such as the polar regions are too expensive and that governments should spend the money on problems at home. Others believe that this research is essential. Discuss both views and give your own opinion. Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.",
    },
  },
  MT05: {
    focus: "UNICOACH Weekly 5 (15/11/2026): Task 1 Visitors to five heritage sites (thousands per year); Task 2 opinion.",
    t1: {
      id: 'mt05-t1', category: 'weekly', chartType: 'table',
      title: "Visitors to five heritage sites (thousands per year)",
      instruction: "The table below shows the number of visitors, in thousands, to five heritage sites in 2000, 2010 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.",
      table: {
        headers: ["Site", "2000", "2010", "2020"],
        rows: [
          ["Harbour museum", 120.0, 260.0, 310.0],
          ["Roman fort", 85.0, 90.0, 70.0],
          ["Castle gardens", 210.0, 205.0, 240.0],
          ["Industrial railway", 40.0, 95.0, 180.0],
          ["Abbey ruins", 150.0, 130.0, 95.0],
        ],
      },
    },
    t2: {
      id: 'mt05-t2', category: 'weekly', type: "opinion",
      prompt: "Some people believe that governments should invest more in renewable energy sources, such as wave and tidal power, even if these are more expensive than fossil fuels. To what extent do you agree or disagree? Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.",
    },
  },
  MT06: {
    focus: "UNICOACH Weekly 6 (22/11/2026): Task 1 Household waste recycled in five cities (% of total); Task 2 discussion.",
    t1: {
      id: 'mt06-t1', category: 'weekly', chartType: 'table',
      title: "Household waste recycled in five cities (% of total)",
      instruction: "The table below shows the percentage of household waste that was recycled in five cities in 2005, 2015 and 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.",
      table: {
        headers: ["City", "2005", "2015", "2025"],
        rows: [
          ["Aldermoor", 18.0, 31.0, 52.0],
          ["Brightwell", 42.0, 47.0, 49.0],
          ["Carrick", 12.0, 29.0, 38.0],
          ["Dunmere", 35.0, 33.0, 27.0],
          ["Eastvale", 25.0, 44.0, 61.0],
        ],
      },
    },
    t2: {
      id: 'mt06-t2', category: 'weekly', type: "discussion",
      prompt: "Some people believe that scientists should be free to edit human genes to prevent inherited diseases. Others think that this research is dangerous and should be banned. Discuss both views and give your own opinion. Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.",
    },
  },
  MT07: {
    // Phan chốt 23–24/11/2026: Weekly lấy đề từ bộ HIT (đề thi thật). Task 1 = HIT-W1-13 (BC Huỳnh Mẫn Đạt 8/8/2026), Task 2 = HIT-W-10 (BC 188 Cầu Giấy 17/8/2026).
    focus: "UNICOACH Weekly 7 (29/11/2026): Task 1 percentage of employers in four sectors having difficulty finding three types of staff, 2003 and 2004 (table); Task 2 discussion (young people choosing their future job).",
    t1: {
      id: 'mt07-t1', category: 'weekly', chartType: 'table',
      title: "Percentage of employers having difficulty in finding staff, by sector (2003 and 2004)",
      instruction: "The table below shows the percentage of employers in various sectors having difficulty in finding staff in 2003 and 2004. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.",
      unit: '%',
      table: {
        headers: ["Sector", "Skilled workers 2003", "Skilled workers 2004", "Unskilled workers 2003", "Unskilled workers 2004", "Technical and managerial staff 2003", "Technical and managerial staff 2004"],
        rows: [
          ["Manufacturing", 45, 51, 26, 28, 8, 6],
          ["Building", 42, 45, 21, 23, 14, 10],
          ["Commerce", 47, 41, 22, 19, 2, 0],
          ["Services", 41, 45, 20, 29, 5, 2],
        ],
      },
    },
    t2: {
      id: 'mt07-t2', category: 'weekly', type: "discussion",
      prompt: "Some people say young people should be completely free to choose their future job but others think young people must be more realistic in their choice. Discuss both views and give your own opinion. Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.",
    },
  },
  MT08: {
    // Phan chốt 23–24/11/2026: Weekly lấy đề từ bộ HIT (đề thi thật). Task 1 = HIT-W1-12 (IDP Đà Nẵng 11/8/2026), Task 2 = HIT-W-09 (IDP Green Edu Tân Sơn Nhì 16/8/2026).
    focus: "UNICOACH Weekly 8 (06/12/2026): Task 1 students in six departments at an Australian university in 2009 — % female, % first language not English, % born outside Australia (table); Task 2 opinion (housing shortage in big cities, only government action can solve it).",
    t1: {
      id: 'mt08-t1', category: 'weekly', chartType: 'table',
      title: "Students studying in various departments at an Australian university in 2009",
      instruction: "The table shows information about students studying in six different departments at an Australian university in 2009. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.",
      unit: '%',
      table: {
        headers: ["Department", "% Female", "% first language not English", "% Born outside Australia"],
        rows: [
          ["English", 67, 16, 27],
          ["Physics", 37, 38, 44],
          ["Chemistry", 29, 32, 47],
          ["Modern languages", 63, 41, 54],
          ["History", 58, 10, 18],
          ["Maths", 42, 36, 43],
        ],
      },
    },
    t2: {
      id: 'mt08-t2', category: 'weekly', type: "opinion",
      prompt: "The shortage of housing in big cities can cause severe social consequences. Only government action can solve this problem. To what extent do you agree or disagree? Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.",
    },
  },
  MT09: {
    focus: "UNICOACH Weekly 9 (13/12/2026): Task 1 How children travelled to school in one city (% of children); Task 2 adv-disadv.",
    t1: {
      id: 'mt09-t1', category: 'weekly', chartType: 'table',
      title: "How children travelled to school in one city (% of children)",
      instruction: "The table below shows the percentage of children who used four methods of travelling to school in one city in 2000, 2010 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.",
      table: {
        headers: ["Method", "2000", "2010", "2020"],
        rows: [
          ["Car", 24.0, 35.0, 48.0],
          ["Bus", 30.0, 28.0, 25.0],
          ["Walking", 38.0, 28.0, 19.0],
          ["Cycling", 8.0, 9.0, 8.0],
        ],
      },
    },
    t2: {
      id: 'mt09-t2', category: 'weekly', type: "adv-disadv",
      prompt: "In many cities, the authorities are limiting the use of private cars in the city centre. Do the advantages of this development outweigh the disadvantages? Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.",
    },
  },
  MT10: {
    // Phan chốt 23–24/11/2026 (nhắc lại 16/12): Weekly lấy đề từ bộ HIT (đề thi thật). Task 1 = HIT-W1-11 (IDP LVS 8/8/2026), Task 2 = HIT-W-14 (BC 188 Cầu Giấy 24/8/2026).
    focus: "UNICOACH Weekly 10 (20/12/2026): Task 1 number of adults and children in a wildlife survey in Britain, 2001–2009 (table); Task 2 two-part question (laws limiting working hours: why introduced, positive or negative).",
    t1: {
      id: 'mt10-t1', category: 'weekly', chartType: 'table',
      title: "Number of people who participated in a wildlife survey in Britain, 2001–2009",
      instruction: "The table below shows the number of people who participated in a wildlife survey in Britain from 2001 to 2009. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.",
      table: {
        headers: ["Year", "Adults", "Children", "Total"],
        rows: [
          ["2001", "36,000", "12,000", "48,000"],
          ["2003", "212,000", "36,000", "248,000"],
          ["2005", "332,000", "32,000", "364,000"],
          ["2007", "331,000", "31,000", "362,000"],
          ["2009", "270,000", "270,000", "540,000"],
        ],
      },
    },
    t2: {
      id: 'mt10-t2', category: 'weekly', type: "two-part",
      prompt: "Some countries have introduced laws to limit working hours for employees. Why are these laws introduced? Do you think they are a positive or negative development? Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.",
    },
  },
  MT11: {
    focus: "UNICOACH Weekly 11 (27/12/2026): Task 1 Average time spent on three media each day by age group (minutes); Task 2 problem-solution.",
    t1: {
      id: 'mt11-t1', category: 'weekly', chartType: 'table',
      title: "Average time spent on three media each day by age group (minutes)",
      instruction: "The table below shows the average number of minutes per day that people in three age groups spent on watching television, using social media and listening to the radio in one country in 2025. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.",
      table: {
        headers: ["Age group", "Television", "Social media", "Radio"],
        rows: [
          ["16–24", 45.0, 165.0, 20.0],
          ["25–54", 120.0, 95.0, 55.0],
          ["55 and over", 215.0, 35.0, 85.0],
        ],
      },
    },
    t2: {
      id: 'mt11-t2', category: 'weekly', type: "problem-solution",
      prompt: "In many countries, people are working longer hours than they did in the past, and they have less time for family and friends. What problems does this cause? What can be done to solve these problems? Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.",
    },
  },
  MT12: {
    // Phan chốt 27/12/2026: Weekly 12–20 lấy từ bộ IELTS real / HIT (thay đề tự soạn MT12 cũ).
    // Task 1 = HIT-W1-04 (IDP NEU 20/9/2026), số liệu đọc từ biểu đồ gốc (làm tròn 0,5%); Task 2 = HIT-W-06.
    focus: "UNICOACH Weekly 12 (03/01/2027): Task 1 percentage of people visiting a museum at least once a year by age group, 1980–2010 (line); Task 2 advantages/disadvantages (oil and gas in untouched natural areas).",
    t1: {
      id: 'mt12-t1', category: 'weekly', chartType: 'line',
      title: "Percentage of people visiting a museum at least once a year, by age group, 1980–2010",
      instruction: "The graph below shows the percentage of people visiting a museum at least once a year between 1980 and 2010. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.",
      unit: '%',
      categories: ['1980', '1985', '1990', '1995', '2000', '2005', '2010'],
      series: [
        { name: '15–24', values: [20, 23, 25.5, 24.5, 24.5, 24.5, 22] },
        { name: '25–34', values: [35.5, 33, 28, 36, 36, 35, 34] },
        { name: '35–49', values: [37, 33.5, 28, 39, 39, 39, 37] },
        { name: '50+', values: [47, 48, 49, 45, 44, 43, 41.5] },
      ],
      notes: ['Values are read from the original graph and are approximate (to the nearest 0.5%).'],
    },
    t2: {
      id: 'mt12-t2', category: 'weekly', type: 'adv-disadv',
      prompt: "The increased world demand for oil and gas has made it necessary for locating these sources in remote and untouched natural areas. Do you think the advantages outweigh the disadvantages of damaging these natural areas? Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.",
    },
  },
  MT13: {
    // Task 1 = HIT-W1-Q1-01 (Forecast Q1/2027, Phan đồng ý dùng 27/12 vì HIT không có process); Task 2 = HIT-W-03 (BC Huỳnh Mẫn Đạt 8/8/2026).
    focus: "UNICOACH Weekly 13 (10/01/2027): Task 1 process of growing and preparing pineapples and pineapple products (process); Task 2 opinion (factors outside the home and children's development).",
    t1: {
      id: 'mt13-t1', category: 'weekly', chartType: 'process',
      title: "Growing and preparing pineapples and pineapple products",
      instruction: "The diagram below shows the process of growing and preparing pineapples and pineapple products. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.",
      steps: [
        'Crowns planted 26 cm apart (23–30°C)',
        'Plants grow for 7 months',
        'Sprayed with ethylene',
        'Fruit grows for 5 more months (about 30 cm tall, 2 kg)',
        'Harvested pineapples washed',
        'Route 1 — juice: top removed, peeled, core removed, put into an extractor, juice packed',
        'Route 2 — canned: top removed, peeled, cut in half, sliced, core removed, canned',
        'Route 3 — fresh: whole fruit waxed, packed in boxes, shipped for export',
      ],
      notes: [
        'Growing takes about 12 months in total (7 months before ethylene spraying, then 5 months).',
        'After washing, the process divides into three routes: juice, canned slices and fresh fruit for export.',
      ],
    },
    t2: {
      id: 'mt13-t2', category: 'weekly', type: 'opinion',
      prompt: "Although families have influence on children's development, factors outside the home play a bigger part in their lives nowadays. To what extent do you agree or disagree? Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.",
    },
  },
  MT14: {
    // Task 1 = HIT-W1-01 (BC Sông Hồng Eco Vinh 31/10/2026), số liệu đọc từ biểu đồ gốc; Task 2 = HIT-W-07.
    focus: "UNICOACH Weekly 14 (17/01/2027): Task 1 wind-generated energy in four countries, 1985–2000 (bar); Task 2 problem-solution (unlimited use of private cars).",
    t1: {
      id: 'mt14-t1', category: 'weekly', chartType: 'bar',
      title: "Wind-generated energy in four countries, 1985–2000 (megawatt-hours)",
      instruction: "The chart below shows the amount of energy generated from wind in four countries from 1985 to 2000. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.",
      unit: 'megawatt-hours',
      categories: ['1985', '1990', '1995', '2000'],
      series: [
        { name: 'India', values: [200, 400, 800, 1200] },
        { name: 'Denmark', values: [220, 430, 1200, 1630] },
        { name: 'Germany', values: [400, 625, 800, 900] },
        { name: 'USA', values: [1200, 1630, 1600, 1000] },
      ],
      notes: ['Values are read from the original chart and are approximate.'],
    },
    t2: {
      id: 'mt14-t2', category: 'weekly', type: 'problem-solution',
      prompt: "People often use their cars for domestic, working and personal needs. However, the unlimited number of cars causes several problems. What are these problems, and what can be done to discourage people from using their cars? Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.",
    },
  },
  MT15: {
    // Task 1 = HIT-W1-Q1-08 (Forecast Q1/2027, map), vẽ lại theo hình gốc ở lưới 12×8; Task 2 = HIT-W-13.
    focus: "UNICOACH Weekly 15 (24/01/2027): Task 1 changes to a zoo in Australia, 1960 and now (map); Task 2 two-part question (spending on bicycle use and traffic problems).",
    t1: {
      id: 'mt15-t1', category: 'weekly', chartType: 'map',
      title: "A zoo in Australia: 1960 and now",
      instruction: "The map below shows the changes that have taken place at a zoo in Australia between 1960 and now. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.",
      mapPanels: [
        { label: '1960', zones: [
          { name: "Harbour", type: 'water', x: 0, y: 0, w: 12, h: 1.2 },
          { name: "African animals", type: 'park', x: 0.5, y: 1.7, w: 3.5, h: 1 },
          { name: "Australian animals", type: 'park', x: 0.5, y: 3, w: 3.5, h: 1 },
          { name: "Birds", type: 'park', x: 5.6, y: 1.6, w: 1.8, h: 1 },
          { name: "Seal Show", type: 'other', x: 8, y: 1.6, w: 2, h: 1 },
          { name: "Chimpanzees", type: 'park', x: 5.4, y: 3, w: 3, h: 1 },
          { name: "Gift Shop", type: 'commercial', x: 4.6, y: 5, w: 1.6, h: 1.4 },
          { name: "Picnic Area", type: 'park', x: 9.6, y: 2.8, w: 2.2, h: 3.6 },
        ] },
        { label: 'Now', zones: [
          { name: "Harbour", type: 'water', x: 0, y: 0, w: 12, h: 1.2 },
          { name: "Ferry", type: 'other', x: 4.8, y: 0.2, w: 1.5, h: 0.8, isNew: true },
          { name: "Entrance (north)", type: 'other', x: 6.8, y: 0.2, w: 1.6, h: 0.8, isNew: true },
          { name: "Wild animals", type: 'park', x: 0.5, y: 1.7, w: 3.5, h: 1, isNew: true },
          { name: "Australian animals", type: 'park', x: 0.5, y: 3, w: 3.5, h: 1 },
          { name: "African animals", type: 'park', x: 4.6, y: 2.6, w: 2, h: 1.2 },
          { name: "Seal Show", type: 'other', x: 6.9, y: 2.6, w: 2, h: 1 },
          { name: "Cable car", type: 'other', x: 7.4, y: 1.3, w: 1, h: 5.6, isNew: true },
          { name: "Gift Shop (larger)", type: 'commercial', x: 4.4, y: 5, w: 2.2, h: 2, isNew: true },
          { name: "Picnic Area", type: 'park', x: 9.6, y: 1.8, w: 2.2, h: 4.8 },
          { name: "Entrance (south)", type: 'other', x: 2.6, y: 6.8, w: 1.8, h: 1, isNew: true },
        ] },
      ],
      notes: [
        '1960: no entrances on the harbour side; one path ran from the south-west towards the harbour; Birds and Chimpanzees enclosures in the centre; small gift shop south of the centre; picnic area in the east.',
        'Now: a ferry stop and a new north entrance on the harbour, plus a new south entrance; Birds and Chimpanzees removed; African animals moved to the centre (where Birds/Chimpanzees were) and Wild animals added in the west; a cable car links the north entrance with a larger gift shop; the seal show and picnic area remain (picnic area slightly larger).',
      ],
    },
    t2: {
      id: 'mt15-t2', category: 'weekly', type: 'two-part',
      prompt: "Some countries spend a lot of money to make bicycle usage easier. Why is this? Is this the best solution to traffic problem? Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.",
    },
  },
  MT16: {
    // Task 1 = HIT-W1-02 (pie); Task 2 = HIT-W-01.
    focus: "UNICOACH Weekly 16 (31/01/2027): Task 1 modes of transport used by city residents, 2010 and 2020 (pie); Task 2 discussion (government spending on the arts vs health and education).",
    t1: {
      id: 'mt16-t1', category: 'weekly', chartType: 'pie',
      title: "Modes of transport used by city residents, 2010 and 2020",
      instruction: "The charts show the proportion of different modes of transportation used by city residents in 2010 and 2020. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.",
      unit: '%',
      pies: [
        { label: '2010', slices: [ { label: 'Car', value: 50 }, { label: 'Public transport', value: 20 }, { label: 'Walking', value: 15 }, { label: 'Bicycle', value: 10 }, { label: 'Others', value: 5 } ] },
        { label: '2020', slices: [ { label: 'Car', value: 40 }, { label: 'Public transport', value: 30 }, { label: 'Bicycle', value: 15 }, { label: 'Walking', value: 10 }, { label: 'Others', value: 6 } ] },
      ],
      notes: ['The 2020 figures in the original chart add up to 101% because of rounding.'],
    },
    t2: {
      id: 'mt16-t2', category: 'weekly', type: 'discussion',
      prompt: "Governments spend a lot of money on the arts. Some people say that this is justified, while others argue that they should spend this money on health and education. Discuss both views and give your opinion. Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.",
    },
  },
  MT17: {
    // Task 1 = HIT-W1-10 (bar), số liệu đọc từ biểu đồ gốc; Task 2 = HIT-W-12. Đợt mùng 2 Tết (Phan chốt vẫn thi).
    focus: "UNICOACH Weekly 17 (07/02/2027): Task 1 percentage of renewable fuel used in transport in six EU countries and the EU average, 2009 and 2010 (bar); Task 2 opinion (small gap between rich and poor and a happier society).",
    t1: {
      id: 'mt17-t1', category: 'weekly', chartType: 'bar',
      title: "Percentage of fuel from renewable energy used in the transport sector, 2009 and 2010",
      instruction: "The chart below shows the percentage of fuel from renewable energy used in the transport sector in six European Union (EU) countries in 2009 and 2010, compared to the average. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.",
      unit: '%',
      categories: ['Slovakia', 'Austria', 'France', 'Poland', 'Spain', 'Greece', 'EU average'],
      series: [
        { name: '2009', values: [9.5, 6.5, 6.1, 5, 3.5, 1.2, 4.2] },
        { name: '2010', values: [7.8, 5.2, 6.1, 6, 4.8, 2, 4.8] },
      ],
      notes: ['Values are read from the original chart and are approximate.'],
    },
    t2: {
      id: 'mt17-t2', category: 'weekly', type: 'opinion',
      prompt: "Some people believe that the best way to produce a happier society is to ensure that there are only small differences between the richest and the poorest members. To what extent do you agree or disagree? Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.",
    },
  },
  MT18: {
    // Task 1 = HIT-W1-Q1-11 (Forecast Q1/2027, process); Task 2 = HIT-W-11.
    focus: "UNICOACH Weekly 18 (14/02/2027): Task 1 the process of making soft cheese (process); Task 2 problem–solution (overexploitation of natural resources).",
    t1: {
      id: 'mt18-t1', category: 'weekly', chartType: 'process',
      title: "The process of making soft cheese",
      instruction: "The diagram below shows the process of making soft cheese. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.",
      steps: [
        'Mixing: water and milk are mixed',
        'Cooling: 5°C for 2 hours (mixed)',
        'Fermentation: salt added; 35°C for 6 hours (heated)',
        'Evaporation: 100°C for 8 hours; steam released',
        'Cooling: 5°C for 6 hours',
        'Filtering: soft cheese collected at the top; waste water filtered out at the bottom',
      ],
      notes: [
        'The mixture changes from a liquid to a thick liquid during the process.',
        'Two stages are mixed (mixing and the first cooling) and two are heated (fermentation and evaporation).',
      ],
    },
    t2: {
      id: 'mt18-t2', category: 'weekly', type: 'problem-solution',
      prompt: "The overexploitation of natural resources, such as fossil fuels, fresh water, and forests, has become a critical global issue. What are the dangers associated with this trend, and what measures can be taken by governments and individuals to solve this problem? Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.",
    },
  },
  MT19: {
    // Task 1 = HIT-W1-05 (table). Ảnh gốc ghi cột "In 2024" nhưng đề ghi 1994 và 2004 (số liệu khớp 2004, ví dụ Ba Lan 19%) → dùng 2004.
    // Task 2 = HIT-W-Q1-11 (Forecast Q1/2027, two-part).
    focus: "UNICOACH Weekly 19 (21/02/2027): Task 1 unemployment rates in nine countries, 1994 and 2004 (table); Task 2 two-part question (parents putting pressure on children).",
    t1: {
      id: 'mt19-t1', category: 'weekly', chartType: 'table',
      title: "Percentage of the labour force unemployed in nine countries, 1994 and 2004",
      instruction: "The table below shows the percentage of the labour force unemployed across nine countries in 1994 and 2004. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.",
      table: {
        headers: ['Country', '1994', '2004'],
        rows: [["Ireland", "14.8%", "4.4%"], ["Poland", "12.4%", "19%"], ["Italy", "11.8%", "8.4%"], ["Canada", "10.6%", "7.7%"], ["The UK", "9.5%", "4.7%"], ["Germany", "7%", "9.4%"], ["The USA", "7.2%", "5.4%"], ["Australia", "5%", "5.4%"], ["Japan", "2.7%", "4.7%"]],
      },
    },
    t2: {
      id: 'mt19-t2', category: 'weekly', type: 'two-part',
      prompt: "Nowadays, some parents put a lot of pressure on their children. What is the reason for this? Is this a positive or negative development for the children? Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.",
    },
  },
  MT20: {
    // Task 1 = HIT-W1-16 (line), số liệu đọc từ biểu đồ gốc; Task 2 = HIT-W-04.
    focus: "UNICOACH Weekly 20 (28/02/2027): Task 1 population of a country by age group, 1960 with a forecast to 2040 (line); Task 2 opinion (children watching television to learn).",
    t1: {
      id: 'mt20-t1', category: 'weekly', chartType: 'line',
      title: "Population by age group (% of total), 1960–2040",
      instruction: "The graph below shows the population of a particular country by age groups starting in 1960 and including a forecast to 2040. Summarise the information by selecting and reporting the main features, and make comparisons where relevant. Write at least 150 words.",
      unit: '%',
      categories: ['1960', '1970', '1980', '1990', '2000', '2010', '2020', '2030', '2040'],
      series: [
        { name: 'Age 0–14', values: [30, 25, 25, 20, 15, 13, 12, 11, 10] },
        { name: 'Age 15–64', values: [55, 60, 57, 60, 57, 55, 50, 47, 45] },
        { name: 'Age 65+', values: [15, 15, 18, 21, 25, 30, 35, 40, 45] },
      ],
      notes: ['Values are read from the original graph and are approximate. Figures after the present are forecasts.'],
    },
    t2: {
      id: 'mt20-t2', category: 'weekly', type: 'opinion',
      prompt: "Children can learn effectively by watching television. Therefore they should be encouraged to watch television regularly at school and at home. To what extent do you agree or disagree? Give reasons for your answer and include any relevant examples from your own knowledge or experience. Write at least 250 words.",
    },
  },
};

/** Tra đề theo mã: đề tuần (MTnn) trước, rồi đến kho P01–P18. Trả về null nếu không có. */
export function resolvePaper(rawId: unknown): ResolvedPaper | null {
  const id = String(rawId || '').toUpperCase();
  const w = WEEKLY_PAPERS[id];
  if (w) return { paper: { id, level: 'weekly', focus: w.focus }, t1: w.t1, t2: w.t2 };
  const p = TEST_PAPERS.find(x => x.id === id);
  const t1 = p && TASK1_BANK.find(t => t.id === p.task1Id);
  const t2 = p && TASK2_BANK.find(t => t.id === p.task2Id);
  if (!p || !t1 || !t2) return null;
  return { paper: { id: p.id, level: p.level, focus: p.focus }, t1, t2 };
}

export const WEEKLY_PAPER_IDS = Object.keys(WEEKLY_PAPERS);
