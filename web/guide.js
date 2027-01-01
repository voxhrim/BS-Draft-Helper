(() => {
  // Боевая шпаргалка после пика (BS Draft Helper v2)
  // Ноль воды и ноль общих гайдов на своего бойца — только краткий план
  // под 6 конкретных бойцов ЭТОГО матча (читается за 3–5 секунд перед стартом).

  const ENEMY_VS = {
  "SHELLY": {
    "any": [
      "Проверяй кусты, держи дистанцию и не подходи под ульту.",
      "Scout bushes, keep range, never step close to Super."
    ],
    "melee": [
      "В упор сносит ультой — не лезь на неё, сначала вымани ульту или смени фланг.",
      "Super deletes up close — avoid 1v1, bait Super or swap lane."
    ]
  },
  "COLT": {
    "any": [
      "Резко смещайся вбок (не беги по прямой) — очереди пойдут мимо.",
      "Strafe sharply sideways (never straight) to dodge full clips."
    ],
    "melee": [
      "Сближайся по стенам, пока он их не сломал, и рви траекторию вбок.",
      "Close in while walls stand and dodge sideways off his line."
    ]
  },
  "BULL": {
    "any": [
      "Держи дистанцию, ломай его кусты и не заходи за угол вслепую.",
      "Kite at range, break his bushes, never face-check corners."
    ],
    "melee": [
      "В упор перебивает уроном — держи край радиуса или меняй фланг.",
      "Out-bursts up close — avoid point-blank trades or lane-swap."
    ]
  },
  "BROCK": {
    "any": [
      "Не стой на краю его дальности (там шире взрыв) — уходи вбок, не назад.",
      "Don't hover at max range (wide splash) — dodge sideways, not back."
    ],
    "melee": [
      "Вымани прыжок (Rocket Laces), затем забирай на средней дистанции.",
      "Bait out Rocket Laces jump first, then close in and finish."
    ]
  },
  "RICO": {
    "any": [
      "Ломай стены на его фланге и не стой у углов узких коридоров.",
      "Break his lane walls early and stay off tight corridor corners."
    ],
    "melee": [
      "Берегись шаров в упор (Multiball Launcher) — заходи после гаджета.",
      "Respect Multiball Launcher up close — engage after it's spent."
    ]
  },
  "SPIKE": {
    "any": [
      "Уклоняйся против закрутки (Curveball) и не подходи вплотную.",
      "Dodge against Curveball's spin and respect close-range burst."
    ],
    "melee": [
      "Вымани гаджет на шипы (Popping Pincushion) или ульту — в упор он сносит.",
      "Bait Popping Pincushion/Super first or he melts you up close."
    ]
  },
  "BARLEY": {
    "any": [
      "Сломай его стены или заходи в упор — без укрытий он беззащитен.",
      "Break his cover or dive him — without walls Barley falls apart."
    ],
    "melee": [
      "Вымани лужу замедления (Sticky Syrup) и сразу добивай.",
      "Bait his slow puddle (Sticky Syrup) then finish him cleanly."
    ]
  },
  "JESSIE": {
    "any": [
      "Не стой рядом с союзниками (отскок) и сразу сноси турель.",
      "Spread out to avoid bounce shots and burst Scrappy ASAP."
    ]
  },
  "NITA": {
    "any": [
      "Держи дистанцию, чтобы не набила медведя; медведя сноси сразу.",
      "Kite at range to delay Bruce; focus the bear before it pushes."
    ],
    "melee": [
      "Не стой рядом с медведем под щитом/ускорением — бей саму Ниту.",
      "Watch Faux Fur/Hyper Bear burst — focus Nita directly."
    ]
  },
  "DYNAMIKE": {
    "any": [
      "Следи за зелёным кругом стана (Satchel Charge) и лови на перезарядке.",
      "Watch green stun halo (Satchel Charge) and punish on reload."
    ],
    "melee": [
      "Перепрыгивай шашки, вымани стан и забирай в упор.",
      "Dodge sticks, bait stun gadget, and burst up close."
    ]
  },
  "EL PRIMO": {
    "any": [
      "Не подходи вплотную и держи отталкивание/стан под его прыжок.",
      "Stay out of punch range and save CC/knockback for his jump."
    ],
    "melee": [
      "Перебивает в ближнем бою и сбивает ульты — избегай 1v1.",
      "Wins melee brawls and cancels Supers — avoid 1v1."
    ]
  },
  "MORTIS": {
    "any": [
      "Не вставайте в одну линию (хилится ультой со всех), береги сейв под рывок.",
      "Don't line up for multi-hit Super; hold peel for his dash-in."
    ],
    "melee": [
      "В затяжной драке у него мало урона — встречай и перебивай в упор.",
      "Mortis has low sustained DPS — punish him hard in melee."
    ]
  },
  "CROW": {
    "any": [
      "Не давай травить себя бесплатно и отходи под ядом (может замедлить Slowing Toxin).",
      "Don't take free poison hits and back up while tagged (watch Slowing Toxin)."
    ],
    "melee": [
      "Не бегай за ним под замедлением — лови только после его прыжка.",
      "Don't chase through slows — punish once he commits his jump."
    ]
  },
  "POCO": {
    "any": [
      "Не подставляйтесь втроём под одну волну; забирайте фокусом его или танка.",
      "Don't stack into his wave; focus Poco or his pocket target down."
    ]
  },
  "BO": {
    "any": [
      "Прощёлкивай мины (шаг на край и назад) и сразу ломай тотем.",
      "Safely trip his mines (step in and out) and destroy his totem."
    ],
    "melee": [
      "Прощёлкивай мины рывком/шагом и сноси тотем; вблизи он слабее.",
      "Trip mines safely, clear totem, and pressure him up close."
    ]
  },
  "PIPER": {
    "any": [
      "Прячься за стенами и призывами; на лоу-HP помни про самонаводку (Homemade Recipe).",
      "Use walls/spawns for cover; watch Homemade Recipe at low HP."
    ],
    "melee": [
      "Вымани отталкивание (Auto Aimer) или ульту — без них забирается в упор.",
      "Bait Auto Aimer or Super — without them she's a free kill up close."
    ]
  },
  "PAM": {
    "any": [
      "Сразу ломай станцию хила и не подходи вплотную, пока есть гаджет на патроны (Scrapsucker).",
      "Clear her healing turret early and bait Scrapsucker before diving."
    ],
    "melee": [
      "Гаджет (Scrapsucker) сожжёт твои патроны в упор — заходи после него.",
      "Scrapsucker drains all your ammo up close — wait until it's spent."
    ]
  },
  "TARA": {
    "any": [
      "Не сбивайтесь в кучу под её ульту; теней чисти уроном по площади.",
      "Never clump when Tara has Super; clear shadows with splash."
    ],
    "melee": [
      "В упор сносит картами и ультой — не прыгай в неё на полном HP.",
      "Shreds up close with cards + Super — don't dive her at full HP."
    ]
  },
  "DARRYL": {
    "any": [
      "Следи за автозарядкой ульты и держи контроль/урон на конец переката.",
      "Track his auto-charging Super and burst/CC right as his roll ends."
    ],
    "melee": [
      "В упор сносит за два выстрела — не дерись с ним лоб в лоб.",
      "Two-shots up close — avoid head-on melee duels."
    ]
  },
  "PENNY": {
    "any": [
      "Не стой за союзником или бочкой (урон сквозь цель) и сразу ломай пушку.",
      "Never stand behind allies/barrel (splash!) and clear mortar ASAP."
    ],
    "melee": [
      "Осторожно с бочкой в упор (Salty Barrel — сильный взрыв), сначала вымани её.",
      "Respect point-blank Salty Barrel burst — bait it before committing."
    ]
  },
  "FRANK": {
    "any": [
      "Держи стан/отталкивание на замах ульты; чем меньше у него HP, тем быстрее он бьёт.",
      "Save CC to cancel his Super windup; he swings much faster at low HP!"
    ],
    "melee": [
      "Осторожно с притяжкой (Irresistible Attraction) и быстрыми ударами на лоу-HP.",
      "Watch his pull gadget and rapid low-HP swings."
    ]
  },
  "GENE": {
    "any": [
      "Прячься за стенами и призывами, когда готова рука; не выноси гемы в открытую.",
      "Block Pull with walls/spawns when Super is charged."
    ],
    "melee": [
      "Вымани отталкивание гаджетом, затем забирай.",
      "Bait his knockback gadget first, then run him down."
    ]
  },
  "TICK": {
    "any": [
      "Проходи в паузы между минами и сбивай голову на подлёте.",
      "Push through mine gaps and shoot his Head early."
    ],
    "melee": [
      "Вымани гаджет-отталкивание (Last Hurrah) и сразу добивай.",
      "Bait Last Hurrah knockback/shield, then finish easily."
    ]
  },
  "LEON": {
    "any": [
      "Ушёл в инвиз — простреливай фланги и сразу ломай леденец (Lollipop Drop).",
      "Spy-check flanks when he vanishes and break Lollipop Drop."
    ],
    "melee": [
      "В упор огромный урон — не давай ему зайти первым из инвиза.",
      "Huge point-blank burst — don't let him ambush you from stealth."
    ]
  },
  "ROSA": {
    "any": [
      "Ломай/жги кусты, держи дистанцию и не сливай патроны в её щит.",
      "Break her bushes, kite at range, hold burst until her shield ends."
    ],
    "melee": [
      "Не бей в её щит (режет 70% урона) — отойди и заходи после него.",
      "Never trade into her 70% shield — disengage until it fades."
    ]
  },
  "CARL": {
    "any": [
      "Держи любой стан или отталкивание строго под его ульту-крутилку.",
      "Hold any stun/knockback strictly to cancel his Super spin."
    ]
  },
  "BIBI": {
    "any": [
      "Держи дистанцию, лови на задержке удара и замедляй.",
      "Kite at range, exploit swing delay, and slow her down."
    ],
    "melee": [
      "Красная шкала отталкивает и сбивает ульты — заходи сразу после взмаха.",
      "Home Run knockback cancels engages — go in right after she swings."
    ]
  },
  "8-BIT": {
    "any": [
      "Обходи с фланга (он медленный) и сразу ломай турель-усилитель.",
      "Punish slow speed from flanks and destroy his turret."
    ],
    "melee": [
      "Не беги по прямой в его урон — заходи с угла и сноси турель.",
      "Never run straight into his beam — flank from corners and kill turret."
    ]
  },
  "SANDY": {
    "any": [
      "Не отдавай ему первую бурю; простреливай края бури и помни про гаджет-сон.",
      "Deny early Super; sweep Sandstorm edges and watch sleep gadget."
    ]
  },
  "BEA": {
    "any": [
      "Лови заряженный выстрел стеной или призывом — без него у неё мало HP.",
      "Block charged shots with spawns/walls and punish her low HP."
    ],
    "melee": [
      "Заходи сразу после промаха заряженной тычки — у неё нет эскейпа.",
      "Punish right after she misses charged shot — squishy with no escape."
    ]
  },
  "EMZ": {
    "any": [
      "Либо перестреливай с дальней дистанции, либо заходи в упор после гаджета (Friendzoner).",
      "Either outrange her or rush point-blank once Friendzoner is spent."
    ],
    "melee": [
      "Вымани отталкивание (Friendzoner) — вплотную Эмз почти не бьёт.",
      "Bait Friendzoner knockback — point-blank Emz deals tiny damage."
    ]
  },
  "MR. P": {
    "any": [
      "Дави до первой базы, чисти пингвинов уроном по площади и ломай базу.",
      "Pressure before first Super, clear porters with splash, kill base."
    ],
    "melee": [
      "Прорывайся мимо пингвинов и сноси его базу вместе с ним.",
      "Dive past porters and destroy both his base and him."
    ]
  },
  "MAX": {
    "any": [
      "Включила ускорение — сразу отступай от пуша и замедляй её.",
      "Back up immediately on Speed Super and slow/poison her tempo."
    ]
  },
  "JACKY": {
    "any": [
      "Ломай стены/кусты и держи дистанцию — без укрытий она ничего не сделает.",
      "Break cover/bushes and kite — zero range without walls."
    ],
    "melee": [
      "В упор перебивает за счёт отражения урона (Counter Crush) — избегай 1v1.",
      "Counter Crush wins close brawls — avoid 1v1."
    ]
  },
  "GALE": {
    "any": [
      "Перестреливай с дальней дистанции и обходи торнадо (Twister).",
      "Outrange Gale and play around Twister."
    ],
    "melee": [
      "Жёсткий анти-ближник (замедление + торнадо + ульта) — меняй линию.",
      "Hard anti-aggro (slow + Twister + Super) — swap lanes."
    ]
  },
  "NANI": {
    "any": [
      "Не стреляй сильной тычкой в отражение (Return To Sender); дави, пока ведёт Пипа.",
      "Don't shoot burst into Return To Sender; rush her during Peep."
    ],
    "melee": [
      "Лови её, пока стоит на месте в Пипе, но осторожно с уроном в упор.",
      "Ambush her while piloting Peep, but respect point-blank burst."
    ]
  },
  "SPROUT": {
    "any": [
      "Сломай стены и поджимай ближе — в упор Спрауту тяжело попасть.",
      "Break cover and close in — Sprout struggles to hit up close."
    ],
    "melee": [
      "Заходи вплотную — в упор его выстрелы пролетают мимо.",
      "Get point-blank where his shots bounce past you."
    ]
  },
  "SURGE": {
    "any": [
      "Не давай ему набить 2-ю стадию в начале (3 попадания) и не подходи под прыжок.",
      "Starve Stage 1 (deny 3 hits) and respect Super jump."
    ],
    "melee": [
      "Не прыгай в Вольта с ультой или щитом (Power Shield) — сначала вымани прыжок.",
      "Never dive Surge with Super/Power Shield up — bait jump first."
    ]
  },
  "COLETTE": {
    "any": [
      "Не давай набить ульту на танке, сбивай проезд контролем и закрывайся призывами.",
      "Don't feed Super on tanks; interrupt her dash and use spawns."
    ],
    "melee": [
      "Не лови комбо «2 тычки + ульта» (убивает любого); уходи с линии проезда.",
      "Don't eat 2 hits + Super combo (kills anyone); dodge/cancel dash."
    ]
  },
  "AMBER": {
    "any": [
      "Перестреливай с дальней дистанции и сходи с её масла до поджога.",
      "Outrange Amber and step off oil puddles before ignition."
    ],
    "melee": [
      "Осторожно с огненными шарами в упор (Dancing Flames) — заходи, когда выжгла патроны.",
      "Watch Dancing Flames up close — engage when her ammo is low."
    ]
  },
  "LOU": {
    "any": [
      "Сразу выходи с катка, уклоняйся от узких атак и следи за заморозкой.",
      "Exit icy Super immediately, dodge narrow shots, watch freeze bar."
    ],
    "melee": [
      "Заморозка и срез урона (Hypothermia) выключают ближний бой — не лезь в лоб.",
      "Freeze + Hypothermia shut down melee — avoid head-on pushes."
    ]
  },
  "BYRON": {
    "any": [
      "У него мало HP — дави, но на лоу-HP помни про мгновенную ульту.",
      "Squishy — pressure him, but watch his instant Super execute."
    ],
    "melee": [
      "Заходи в него с фланга, но помни про тройной выстрел в упор (Booster Shots).",
      "Dive him cleanly, just watch Booster Shots point-blank."
    ]
  },
  "EDGAR": {
    "any": [
      "Береги отталкивание/контроль строго под прыжок и держись рядом с союзником.",
      "Hold peel/CC strictly for his jump; stay near allies to focus him."
    ],
    "melee": [
      "В упор перебивает отхилом — не дерись 1v1, режь его тыл или добивай на лоу-HP.",
      "Wins point-blank via lifesteal — avoid 1v1, hunt his backline or low-HP."
    ]
  },
  "RUFFS": {
    "any": [
      "Ломай мешки уроном по площади, фокуси усиленного врага, избегай рикошетов.",
      "Clear sandbags with splash, focus his buffed carry, avoid bounces."
    ]
  },
  "STU": {
    "any": [
      "Прикрывайся призывами, не давай первую тычку, бери упреждение под рывок.",
      "Block shots with spawns, deny first hit, lead his side-dash."
    ]
  },
  "BELLE": {
    "any": [
      "Сразу отходи от союзника при попадании (отскок) и смотри капканы на углах.",
      "Split away from tagged allies (bounce!) and watch corner traps."
    ],
    "melee": [
      "Сближайся по стенам и обходи капканы (Nest Egg) на углах.",
      "Close in via walls and sidestep Nest Egg traps."
    ]
  },
  "SQUEAK": {
    "any": [
      "Не жмись к углам и союзникам (бонус урона по толпе), дави быстрым заходом.",
      "Don't clump near allies/corners (Chain Reaction); rush him."
    ],
    "melee": [
      "Убивай до взрыва бомб и обходи лужу замедления (Residue).",
      "Burst him before bombs pop and avoid Residue slow."
    ]
  },
  "GROM": {
    "any": [
      "Уклоняйся ПО ДИАГОНАЛИ (крест летит ровно +) и сокращай дистанцию.",
      "Dodge DIAGONALLY (attacks split strictly +) and close distance."
    ],
    "melee": [
      "Вблизи почти не попадает — иди по диагонали в упор и забирай.",
      "Walk diagonally into point-blank and delete him."
    ]
  },
  "BUZZ": {
    "any": [
      "Не стой в его круге через стену (не давай ульту) и держи отталкивание.",
      "Stay outside his charge ring across walls; save knockback."
    ],
    "melee": [
      "Не лови длинный стан буем — заходи только когда ульта на откате.",
      "Don't eat max-range buoy stun — fight only when Super is down."
    ]
  },
  "GRIFF": {
    "any": [
      "Перестреливай с дальней дистанции и не подходи в упор под обратную ульту.",
      "Outrange Griff and never eat point-blank return Super."
    ],
    "melee": [
      "Сносит в упор обратной ультой — не врывайся в него на полном HP.",
      "Shreds up close with return Super — avoid full-HP dives."
    ]
  },
  "ASH": {
    "any": [
      "Не давай набить ярость в начале, чисти крыс по площади, бей анти-танками.",
      "Deny early Rage, clear rats with splash, melt with anti-tanks."
    ],
    "melee": [
      "На полной ярости бьёт намного сильнее — дерись только пока он без ярости.",
      "Out-damages at full Rage — only fight him at low Rage."
    ]
  },
  "MEG": {
    "any": [
      "Сжигай мех с дистанции и сразу добивай маленькую Мэг после взрыва.",
      "Shred Mecha from range and insta-burst pilot Meg after eject."
    ],
    "melee": [
      "Взрыв меха и его ульта опасны в упор — не лезь в полный мех.",
      "Heavy Metal + Mecha swipe punish close range — avoid full Mecha."
    ]
  },
  "LOLA": {
    "any": [
      "Сноси её клона уроном по площади и не перестреливайся с ней в лоб.",
      "Clear Ego with splash/bounces and avoid raw DPS races."
    ]
  },
  "FANG": {
    "any": [
      "Уклоняйся от дальней обуви (не давай набить ульту) и не стойте рядом под отскок.",
      "Dodge long-range shoes (deny Super) and spread out vs Super chains."
    ],
    "melee": [
      "Помни про стан в комбо (Roundhouse Kick) — не подставляйся на лоу-HP под сброс ульты.",
      "Respect Roundhouse Kick stun combo — don't feed Fresh Kicks reset."
    ]
  },
  "EVE": {
    "any": [
      "Ломай яйцо до вылупления и чисти детёнышей уроном по площади.",
      "Destroy her egg before hatching and clear hatchlings with splash."
    ],
    "melee": [
      "Вымани прыжок (Gotta Go!) и лови, когда она далеко от воды.",
      "Bait Gotta Go! jump and catch her away from water."
    ]
  },
  "JANET": {
    "any": [
      "Сразу ломай динамик (Drop The Bass); пока она в небе — давите её команду 3v2.",
      "Kill Drop The Bass fast; push her team 3v2 while she's airborne."
    ]
  },
  "BONNIE": {
    "any": [
      "Сразу фокуси её в момент выпрыгивания из пушки — там очень мало HP.",
      "Instantly focus mini-Bonnie the moment she jumps out of Clyde."
    ]
  },
  "OTIS": {
    "any": [
      "Перестреливай с дальней дистанции и не лезь, пока у него готова немота.",
      "Outrange Otis and never commit while Silence Super is charged."
    ],
    "melee": [
      "Немота (3с без атак) = мгновенная смерть — сначала вымани ульту.",
      "Silence Super = instant death — never dive until Super is spent."
    ]
  },
  "SAM": {
    "any": [
      "Отрежь его от кастетов на земле и сжигай на подходе.",
      "Zone Sam off his dropped knuckles and kite him down."
    ]
  },
  "GUS": {
    "any": [
      "Не стой рядом с его призраками (взрывает через Kooky Popper) и помни про щит.",
      "Step off his ghosts (Kooky Popper burst) and respect shield."
    ],
    "melee": [
      "Щит отталкивает при влёте — сначала вымани щит, потом добивай.",
      "His self-shield knocks back — bait shield first before all-in."
    ]
  },
  "BUSTER": {
    "any": [
      "НЕ стреляй в его щит (отражает урон!) — обходи сбоку или перекидывай сверху.",
      "STOP shooting his active shield (reflects!) — flank or throw over."
    ],
    "melee": [
      "Осторожно с притяжкой (Slo-Mo Replay); бей сбоку, пока щит активен.",
      "Watch Slo-Mo Replay pull; flank his sides during shield."
    ]
  },
  "CHESTER": {
    "any": [
      "Держи дистанцию (3–4 колокольчика сносят вблизи) и следи за его ультой.",
      "Outrange Chester (3–4 bells shred close) and track his Super."
    ],
    "melee": [
      "Огромный урон в упор — не влетай в Честера на полном HP.",
      "Massive close-range anti-aggro burst — avoid diving full-HP Chester."
    ]
  },
  "GRAY": {
    "any": [
      "Не стой вплотную к тонкой стене (трость тянет сквозь!) и следи за порталом.",
      "Don't hug thin walls (Walking Cane pull!) and watch his portal."
    ]
  },
  "MANDY": {
    "any": [
      "Не беги по центру на старте (луч со спавна!) и дави с фланга.",
      "Don't walk straight mid (spawn Super!) and pressure from flanks."
    ],
    "melee": [
      "Сближайся по стенам, сбивай ей фокус и не иди по центру под луч.",
      "Close in via walls, break her Focus, avoid center Super line."
    ]
  },
  "R-T": {
    "any": [
      "Если разделился — бей по его стоячим ногам с дальней дистанции.",
      "Focus his stationary legs from range if he splits early."
    ],
    "melee": [
      "НЕ прыгай в него при готовой ульте или Out Of Line — в упор мгновенно стирает.",
      "NEVER dive while he has Super/Out Of Line — deletes point-blank."
    ]
  },
  "WILLOW": {
    "any": [
      "Ломай стены; в Броулболе не подходи к своим воротам под её ультой.",
      "Break cover; in Brawl Ball stay away from own goal vs her Super."
    ],
    "melee": [
      "Вымани нырок (Dive) и сразу добивай; во время её ульты бей само тело.",
      "Bait Dive invulnerability then finish; focus her body during Super."
    ]
  },
  "MAISIE": {
    "any": [
      "Уклоняйся на дальней дистанции и берегись комбо «Ульта + рывок Disengage!».",
      "Dodge at max range and respect Super + Disengage! dash combo."
    ]
  },
  "HANK": {
    "any": [
      "Ломай стены и держи дистанцию — никогда не вставай прямо в него.",
      "Break walls and kite — never stand directly on top of him."
    ],
    "melee": [
      "Ульта в упор ваншотит торпедами — держи край радиуса, не лезь в центр.",
      "Point-blank Super torpedoes one-shot — never sit right on top of him."
    ]
  },
  "CORDELIUS": {
    "any": [
      "Не давай заряжать ульту через стены; его Царство Теней выключает твой гипер.",
      "Stay out of his wall charge ring; his Realm cancels your Hypercharge."
    ],
    "melee": [
      "Осторожно с немотой (Poison Mushroom) — заходи, когда гаджет на откате.",
      "Watch Poison Mushroom mute — engage once his gadget is down."
    ]
  },
  "DOUG": {
    "any": [
      "Под меткой хот-дога ПЕРЕСТАНЬ бить его — пережди 2с, затем добивай.",
      "STOP hitting targets with Hot Dog mark — wait it out, then kill."
    ]
  },
  "PEARL": {
    "any": [
      "Дави, пока печь холодная (сразу после очереди/ульты); вблизи опасен взрыв ульты.",
      "Punish right after she burns Heat/Super; respect close-range blast."
    ],
    "melee": [
      "Не влетай в неё с полным нагревом и ультой — сначала вымани взрыв.",
      "Don't dive into full Heat + Super — bait her blast first."
    ]
  },
  "CHUCK": {
    "any": [
      "В Ограблении не трать все патроны на его пролёт — перегоняй по урону в сейф.",
      "In Heist, base-race his safe instead of wasting all ammo on his dash."
    ]
  },
  "CHARLIE": {
    "any": [
      "Сразу разбивай кокон союзника, чисти пауков по площади и держи дистанцию.",
      "Break ally cocoons fast, splash spiders, and outrange her."
    ],
    "melee": [
      "Кокон выключает гипер, а в упор йо-йо бьёт очень быстро — вымани ульту.",
      "Cocoon cancels HC and close yo-yo shreds — bait Super first."
    ]
  },
  "MICO": {
    "any": [
      "Не паникуй — стреляй строго в момент ПРИЗЕМЛЕНИЯ между прыжками.",
      "Hold fire and shoot strictly the instant Mico LANDS between hops."
    ]
  },
  "KIT": {
    "any": [
      "Сразу фокуси Кита, когда он прыгнул на союзника; проверяй кусты от инвиза.",
      "Insta-focus Kit when he latches onto an ally; spy-check stealth."
    ]
  },
  "LARRY & LAWRIE": {
    "any": [
      "Ломай стены и не давай Лори по себе попадать (он перезаряжает Ларри).",
      "Break walls and don't let Lawrie hit you freely (reloads Larry)."
    ],
    "melee": [
      "Вымани обмен местами (Order: Fall Back) и добивай Ларри.",
      "Force Order: Fall Back swap then burst Larry down."
    ]
  },
  "MELODIE": {
    "any": [
      "Не давай бесплатно набить ноты/ульту; встречай у сейфа контролем.",
      "Deny free notes/Super charge; hold CC to punish her dash-in."
    ]
  },
  "ANGELO": {
    "any": [
      "Сбивай долгие заряды призывами и дави сразу после его выстрела.",
      "Block charged arrows with spawns and push right after he fires."
    ],
    "melee": [
      "Вымани прыжок (Stinging Flight) и лови, пока он не над водой.",
      "Bait Stinging Flight escape and catch him off water."
    ]
  },
  "DRACO": {
    "any": [
      "Не стой на кончике копья (×2 урон), вымани 1 HP (Last Stand) и держи дистанцию от дракона.",
      "Avoid spear tip (2× dmg), bait Last Stand, kite Dragon form."
    ]
  },
  "LILY": {
    "any": [
      "Исчезла через Vanish — отойди к союзникам на 3с и жди появления за спиной.",
      "On Vanish, group up for 3s and watch your back for her exit."
    ],
    "melee": [
      "В упор быстро забирает двойным ударом — не подставляйся на лоу-HP.",
      "Fast double-stab burst — keep HP high or let anti-aggro handle her."
    ]
  },
  "BERRY": {
    "any": [
      "Ломай стены, дави в упор и не давай ему с танком стоять на точке.",
      "Break cover, dive Berry early, deny free tank-heal on objectives."
    ],
    "melee": [
      "Вымани отталкивание и вырезай Бэрри раньше его танка.",
      "Bait knockback gadget and eliminate Berry before his tank."
    ]
  },
  "CLANCY": {
    "any": [
      "Не давай ему прокачаться в начале — держи на 1-й стадии с дальней дистанции.",
      "NEVER feed early upgrades — starve him at Stage 1 with range."
    ],
    "melee": [
      "На 3-й стадии его ульта ваншотит — не лезь в него в начале, чтобы не прокачал уровни.",
      "Stage-3 Super deletes melee — never feed his early upgrades."
    ]
  },
  "MOE": {
    "any": [
      "Держи контроль под выход из бура и фокуси сразу при всплытии.",
      "Hold CC/burst for his Driller surface and punish immediately."
    ]
  },
  "KENJI": {
    "any": [
      "Сбей щит (Nigiri Nemesis) слабой тычкой, и только потом вливай основной урон.",
      "Poke off Nigiri Nemesis shield BEFORE committing burst/CC."
    ]
  },
  "SHADE": {
    "any": [
      "Ломай стены в начале матча — без укрытий Шейд теряет всю силу.",
      "Break walls early — without cover Shade loses his win condition."
    ]
  },
  "JUJU": {
    "any": [
      "Сноси куклу Гри-Гри сразу, ломай стены и не лезь к ней на воду/кусты.",
      "Kill Gris-Gris fast, break walls, respect her bush/water range."
    ],
    "melee": [
      "Обойди куклу и заходи на саму Джуджу, когда она на обычной земле.",
      "Bypass Gris-Gris and dive Juju when she's off water/bushes."
    ]
  },
  "MEEPLE": {
    "any": [
      "Стена под его ультой НЕ защищает (простреливает насквозь!); лови на перезарядке.",
      "Walls under his Super give NO cover (pierces!); punish slow reload."
    ],
    "melee": [
      "Вымани стан/отталкивание (Ragequit), затем забирай на перезарядке.",
      "Bait Ragequit stun/knockback first, then punish slow reload."
    ]
  },
  "OLLIE": {
    "any": [
      "Не сбивайтесь в кучу под его рывок с гипнозом и держи дистанцию.",
      "Spread out so he can't multi-hypnotize and kite him."
    ]
  },
  "LUMI": {
    "any": [
      "Не вставай между Луми и лежащими булавами (сильный урон на возврате!).",
      "Never stand between Lumi and grounded morningstars (recall burst!)."
    ],
    "melee": [
      "У неё мало HP — лови на фланге, пока булавы лежат далеко от неё.",
      "Squishy — dive her when her morningstars are thrown far away."
    ]
  },
  "FINX": {
    "any": [
      "Не стреляйся сквозь его купол (твои пули летят медленно) — обходи сбоку.",
      "Don't shoot through his Time Warp dome — flank around it."
    ],
    "melee": [
      "Вымани откат назад (Back To The Finxture), затем добивай.",
      "Bait Back To The Finxture rewind, then finish him."
    ]
  },
  "JAE-YONG": {
    "any": [
      "Дави его напрямую (слабый 1v1) или бей уроном по площади по их связке.",
      "Pressure him directly (weak 1v1) or splash his grouped team."
    ],
    "melee": [
      "У него мало урона 1v1 — забирай, пока он не отхилил команду.",
      "Low 1v1 burst — dive him before he sustains his team."
    ]
  },
  "KAZE": {
    "any": [
      "Держи контроль под её влёт и не оставляй тонких союзников одних.",
      "Hold CC for her dive and don't leave backliners isolated."
    ]
  },
  "ALLI": {
    "any": [
      "Проверяй кусты (Vision/прострел) и держи анти-агро на случай захода.",
      "Scout bushes constantly and hold anti-aggro for her ambush."
    ]
  },
  "TRUNK": {
    "any": [
      "Ломай кусты и стены, держи дистанцию и бей анти-танками.",
      "Break cover/bushes, kite at range, melt with tank counters."
    ]
  },
  "MINA": {
    "any": [
      "Перестреливай с дальней дистанции или сбивай темп контролем.",
      "Outrange Mina with snipers or break her tempo with CC."
    ],
    "melee": [
      "Осторожно с гаджетом против влёта (Capo-What?) — заходи после его отката.",
      "Respect Capo-What? vs dive — commit after gadget is spent."
    ]
  },
  "ZIGGY": {
    "any": [
      "Ломай стены и сокращай дистанцию — без укрытий быстро падает.",
      "Break his cover walls and close in — fragile in the open."
    ],
    "melee": [
      "Обходи укрытия с фланга и забирай вблизи.",
      "Flank around his walls and burst him up close."
    ]
  },
  "PIERCE": {
    "any": [
      "Не перестреливайся с ним в открытом миде — дави с фланга или метателями.",
      "Avoid fair open-mid trades — pressure him with dives/throwers."
    ],
    "melee": [
      "Вымани сейв-гаджет (You Only Brawl Twice), затем забирай в упор.",
      "Bait You Only Brawl Twice escape, then finish up close."
    ]
  },
  "GIGI": {
    "any": [
      "Держись у анти-агро союзника и береги контроль на её влёт.",
      "Stay near anti-aggro allies and hold CC for her engage."
    ]
  },
  "GLOWY": {
    "any": [
      "Фокуси саму Глоуи или бей уроном по площади сразу её и привязанного союзника.",
      "Focus Glowy directly or splash her + tethered ally together."
    ],
    "melee": [
      "Вымани рывок (Slippery Savior) и забирай до того, как отхилит танка.",
      "Bait Slippery Savior dash and take her out before she heals."
    ]
  },
  "SIRIUS": {
    "any": [
      "Чисти призывы уроном по площади и дави самого Сириуса на фланге.",
      "Clear spawns with splash and pressure Sirius directly."
    ]
  },
  "NAJIA": {
    "any": [
      "Выходи из ядовитых луж и перестреливай её с дальней дистанции.",
      "Stay out of poison puddles and outrange her."
    ],
    "melee": [
      "Вымани сейв-гаджет (Najia Jar), затем добивай вблизи.",
      "Bait Najia Jar peel, then finish her up close."
    ]
  },
  "DAMIAN": {
    "any": [
      "Держи дистанцию и бей анти-танками — в упор он силён.",
      "Kite at range with anti-tanks — dangerous up close."
    ],
    "melee": [
      "Силён в ближних стычках с отхилом — избегай 1v1.",
      "Wins melee brawls with sustain — avoid 1v1."
    ]
  },
  "STARR NOVA": {
    "any": [
      "Держи контроль на влёт и не оставляй тонких союзников в одиночку.",
      "Hold CC for her dive and don't leave squishies alone."
    ]
  },
  "BOLT": {
    "any": [
      "Уходи с линии его проката и наказывай анти-танками после остановки.",
      "Sidestep his roll path and melt him once he stops."
    ]
  },
  "NORI": {
    "any": [
      "В Ограблении встречай до сейфа; на остальных картах держи контроль.",
      "Intercept before the safe in Heist; hold CC for her dives."
    ],
    "melee": [
      "Осторожно с сеткой (Gonna Need A Bigger Net — сбивает влёт), вымани её.",
      "Watch Gonna Need A Bigger Net (interrupts dives) — bait it first."
    ]
  },
  "WENDY": {
    "any": [
      "Сбивай щит выстрелами до захода и бей по связке уроном по площади.",
      "Poke down her shield early and splash her + frontline."
    ]
  },
  "COSMO": {
    "any": [
      "Обходи ловушку (Telescope Trap), дави метателями и вымани отталкивание.",
      "Avoid Telescope Trap, pressure with throwers, bait pushback."
    ],
    "melee": [
      "Ловушка (Telescope Trap) запирает рывки — обойди её и вымани отталкивание.",
      "Telescope Trap locks dashes — avoid trap and bait pushback."
    ]
  },
  "VINCE": {
    "any": [
      "Не отдавай открытый мид — сокращай дистанцию с фланга или влётом.",
      "Don't trade slowly in open mid — close in with dives/flanks."
    ],
    "melee": [
      "Сближайся с угла — в упор Винсу тяжело отбиться.",
      "Flank from cover — Vince struggles up close."
    ]
  },
  "THUNDER FROGS": {
    "any": [
      "Ломай стены в начале матча или заходи в упор — без стен они уязвимы.",
      "Break cover walls early or dive them — fragile without walls."
    ],
    "melee": [
      "Перепрыгивай или обходи стены и забирай в упор.",
      "Bypass their walls and burst them up close."
    ]
  },
  "REY": {
    "any": [
      "Не перестреливайся с ним в открытом миде — обходи с фланга или стенами.",
      "Avoid fair open-mid sniper trades — flank or wall him off."
    ],
    "melee": [
      "Сближайся по стенам и не давай ему играть на дистанции.",
      "Close in via walls and deny his range."
    ]
  },
  "RUBY": {
    "any": [
      "Не лови обе карты подряд на танке (урон от макс. HP) и перестреливай с дальности.",
      "Dodge the 2nd card on tanks (% HP burst) and outrange Ruby."
    ]
  }
};

  const pickLang = (pair, isRu) => (Array.isArray(pair) ? (isRu ? pair[0] : pair[1]) : String(pair || ""));

  function isMeleeStyle(b, helpers) {
    return helpers.isDiveAssassin(b) || helpers.isTank(b) || b.class === "tank" || b.class === "assassin";
  }

  function explainSituationalSlot(item, kind, b, enemies, missingEnemies, isRu, helpers) {
    const lo = b.loadout || {};
    const items = kind === "gadget" ? (lo.gadgets || []) : (lo.starPowers || []);
    const rules = kind === "gadget" ? (lo.gadgetRules || []) : (lo.starPowerRules || []);
    if (!item || items.length < 2) {
      // Один метовый вариант без развилки — не засоряем экран очевидным текстом
      return { tag: "", swapHint: "" };
    }

    const matchedRule = rules.find((r) => items[(r.slot || 1) - 1]?.name === item.name);
    const w = matchedRule?.when || {};
    let tag = "";

    if (Array.isArray(w.enemyRolesAny) && w.enemyRolesAny.length) {
      const triggerNames = enemies
        .filter((e) => (e.loadout?.roles || []).some((r) => w.enemyRolesAny.includes(r)))
        .map((e) => helpers.bName(e));
      if (triggerNames.length) {
        tag = isRu ? `Против: ${triggerNames.join(", ")}` : `Vs: ${triggerNames.join(", ")}`;
      }
    } else if (Array.isArray(w.enemyBrawlerIdsAny) && w.enemyBrawlerIdsAny.length) {
      const triggerNames = enemies
        .filter((e) => w.enemyBrawlerIdsAny.includes(e.id))
        .map((e) => helpers.bName(e));
      if (triggerNames.length) {
        tag = isRu ? `Против: ${triggerNames.join(", ")}` : `Vs: ${triggerNames.join(", ")}`;
      }
    } else if (Array.isArray(w.modes) && w.modes.length) {
      tag = isRu ? "Под этот режим" : "For this mode";
    } else if (Array.isArray(w.allyRolesAny) && w.allyRolesAny.length) {
      tag = isRu ? "Под связку с командой" : "For team synergy";
    } else {
      // Ветка по умолчанию, когда альтернативное условие (например, дайв) НЕ сработало
      const altRule = rules.find((r) => items[(r.slot || 1) - 1]?.name !== item.name);
      const aw = altRule?.when || {};
      if (Array.isArray(aw.enemyRolesAny) && aw.enemyRolesAny.length) {
        const hasAggro = aw.enemyRolesAny.includes("Assassin") || aw.enemyRolesAny.includes("Tank");
        const hasWB = aw.enemyRolesAny.includes("Wall Breaker");
        const hasSniper = aw.enemyRolesAny.includes("Sniper");
        if (hasAggro) tag = isRu ? "Дайва нет — на урон/контроль" : "No dive — offense/control";
        else if (hasWB) tag = isRu ? "Стены целы — макс. урон" : "Walls intact — max DPS";
        else if (hasSniper) tag = isRu ? "Без снайперов — по умолчанию" : "No snipers — default";
      }
    }

    // Живая подсказка о смене, только пока враги не закончили драфт
    let swapHint = "";
    if (missingEnemies > 0 && rules.length >= 2) {
      const altItem = items.find((x) => x.name !== item.name);
      const altRule = altItem && rules.find((r) => items[(r.slot || 1) - 1]?.name === altItem.name);
      const aw = altRule?.when || {};
      const er = aw.enemyRolesAny || [];
      if (er.length) {
        if (er.includes("Assassin") || er.includes("Tank")) {
          swapHint = isRu ? `При танке/дайве → ${altItem.name}` : `If tank/dive → ${altItem.name}`;
        } else if (er.includes("Sniper")) {
          swapHint = isRu ? `При снайпере → ${altItem.name}` : `If sniper → ${altItem.name}`;
        } else if (er.includes("Wall Breaker")) {
          swapHint = isRu ? `При сломе стен → ${altItem.name}` : `If wall-break → ${altItem.name}`;
        }
      }
    }

    return { tag, swapHint };
  }

  function buildShortGearTag(gears, b, mt, isRu) {
    const names = (gears || []).map((g) => String(g).toLowerCase());
    const tags = [];
    const mythic = b?.loadout?.mythicGear;
    if (mythic && names.some((n) => n === String(mythic).toLowerCase())) {
      tags.push(isRu ? "Мифик" : "Mythic");
    }
    if (mt.isBushy && names.some((n) => n.includes("vision"))) tags.push(isRu ? "Обзор (кусты)" : "Vision (bushes)");
    if (mt.isBushy && names.some((n) => n.includes("speed"))) tags.push(isRu ? "Скорость (кусты)" : "Speed (bushes)");
    if (names.some((n) => n.includes("reload"))) tags.push(isRu ? "Перезарядка" : "Reload");
    if (names.some((n) => n.includes("super charge"))) tags.push(isRu ? "Заряд ульты" : "Super Charge");
    return tags.slice(0, 2).join(" · ");
  }

  function buildEnemyLineAdvice(myB, enB, val, isRu, helpers) {
    const myU = helpers.upName(myB);
    const enU = helpers.upName(enB);
    const entry = ENEMY_VS[enU] || null;
    const melee = isMeleeStyle(myB, helpers);

    // 1. Точечные взаимодействия конкретно ТВОЕГО бойца с ЭТИМ врагом
    if ((myU === "CROW" || myU === "BYRON") && (helpers.hasRole(enB, "Healer") || helpers.hasTag(enB, "healer"))) {
      return isRu
        ? "Режь ядом его отхил — держи под тегом постоянно."
        : "Cut their healing with poison — keep them tagged.";
    }
    if (helpers.isEarlyWallbreak(myB) && helpers.isThrower(enB)) {
      return isRu
        ? "Сразу вскрой его стены — без укрытий он фри-килл."
        : "Break their walls immediately — free kill without cover.";
    }
    if (helpers.isHardAntiAggro(myB) && helpers.isDiveAssassin(enB)) {
      return isRu
        ? "Прикрывай тыл — держи ульту/гаджет строго на его прыжок."
        : "Guard backline — hold Super/gadget strictly for their dive.";
    }
    if (helpers.isAntiTank(myB) && helpers.isTank(enB)) {
      const tip = entry ? pickLang(entry.any, isRu) : "";
      return isRu
        ? `Твоя цель: выходи на его линию и жги HP. ${tip}`
        : `Priority target: contest their lane and melt HP. ${tip}`;
    }
    if (helpers.isSplash(myB) && helpers.isSpawner(enB)) {
      return isRu
        ? "Чисти призывы уроном по площади и сразу сноси базу/турель."
        : "Clear their spawns with splash and destroy their spawner ASAP.";
    }
    if (helpers.isSpawner(myB) && helpers.isSingleShot(enB)) {
      return isRu
        ? "Дави призывами — выбиваешь все одиночные патроны."
        : "Flood with spawns to drain all their single-shot ammo.";
    }

    // 2. Роль-зависимый короткий контрплей против механики ЭТОГО врага
    if (entry) {
      if (melee && entry.melee) return pickLang(entry.melee, isRu);
      return pickLang(entry.any, isRu);
    }
    return helpers.explainMatchup(myB, enB, null, val, isRu);
  }

  function buildMatchPlan(b, allies, enemies, map, mt, sortedMatchups, assignedEnemy, laneInfo, isRu, helpers) {
    const myU = helpers.upName(b);
    const items = []; // { icon, label, text, kind }

    // 1. Определение линии с учётом реальных союзников
    const pureMidAllies = allies.filter((a) => {
      const mr = helpers.getMapRoles(a.brawler);
      return mr.length === 1 && mr[0] === "Mid Lane";
    });
    let laneTitle = laneInfo.where;
    let laneSub = "";
    if (laneInfo.lane === "both" && pureMidAllies.length >= 1) {
      laneTitle = mt.isBushy && b.class !== "marksman" ? (isRu ? "Фланг (кусты)" : "Flank (bushes)") : (isRu ? "Фланг" : "Flank");
      laneSub = isRu ? `Мид у ${helpers.bName(pureMidAllies[0].brawler)}` : `${helpers.bName(pureMidAllies[0].brawler)} holds mid`;
    } else if (laneInfo.lane === "mid" && pureMidAllies.length >= 1) {
      laneTitle = isRu ? "Мид / Офф-энгл" : "Mid / Off-Angle";
      laneSub = isRu ? `Раздели углы с ${helpers.bName(pureMidAllies[0].brawler)}` : `Split angles with ${helpers.bName(pureMidAllies[0].brawler)}`;
    } else if (assignedEnemy) {
      laneSub = isRu ? `Лучший размен: ${helpers.bName(assignedEnemy.enemy)}` : `Best lane: vs ${helpers.bName(assignedEnemy.enemy)}`;
    }

    // 2. Главные цели (ТОЛЬКО реальные враги с val >= 5)
    const goodTargets = sortedMatchups.filter((m) => m.val >= 5).map((m) => helpers.bName(m.enemy));
    if (goodTargets.length) {
      items.push({
        kind: "good",
        label: isRu ? "🎯 Фокус" : "🎯 Focus",
        text: isRu
          ? `Ищи линию против ${goodTargets.join(", ")}.`
          : `Seek lane vs ${goodTargets.join(", ")}.`,
      });
    }

    // 3. Главные угрозы (ТОЛЬКО реальные враги с val <= -6)
    const hardThreats = sortedMatchups.filter((m) => m.val <= -6);
    if (hardThreats.length) {
      const names = hardThreats.map((m) => helpers.bName(m.enemy)).join(", ");
      // Проверяем, закрывает ли союзник главную угрозу
      const mainThreat = hardThreats[0].enemy;
      const helperAlly = allies.find((a) => helpers.evaluateMatchup(a.brawler, mainThreat, map) >= 6);
      items.push({
        kind: "avoid",
        label: isRu ? "⛔ Избегай 1v1" : "⛔ Avoid 1v1",
        text: helperAlly
          ? (isRu
              ? `Не лезь в ${names} — отдай ${helpers.bName(mainThreat)} союзнику ${helpers.bName(helperAlly.brawler)}.`
              : `Avoid ${names} — let ${helpers.bName(helperAlly.brawler)} take ${helpers.bName(mainThreat)}.`)
          : (isRu
              ? `Не дерись 1v1 с ${names} — меняй фланг или добивай после команды.`
              : `Avoid 1v1 vs ${names} — swap lane or clean up after teammates.`),
      });
    } else if (enemies.length === 3 && !goodTargets.length) {
      items.push({
        kind: "info",
        label: isRu ? "⚖ План" : "⚖ Plan",
        text: isRu ? "Ровный драфт — играй от ошибок врага и копи ульту без риска." : "Even draft — play off enemy mistakes and charge Super safely.",
      });
    }

    // 4. Взаимодействие со СВОЕЙ командой и реальными ролями врагов (СТРОГО если такие бойцы ЕСТЬ в матче!)
    const allyNotes = [];
    const enemyThrowers = enemies.filter((e) => helpers.isThrower(e.brawler));
    const enemyHealers = enemies.filter((e) => helpers.hasRole(e.brawler, "Healer") || helpers.hasTag(e.brawler, "healer"));
    const enemyDivers = enemies.filter((e) => helpers.isDiveAssassin(e.brawler));
    const allyWB = allies.find((a) => helpers.isEarlyWallbreak(a.brawler));
    const allyThrower = allies.find((a) => helpers.isThrower(a.brawler));
    const allySniper = allies.find((a) => a.brawler.class === "marksman");
    const allySupport = allies.find((a) =>
      helpers.hasRole(a.brawler, "Healer") ||
      helpers.SHIELD_SUPPORTS.has(helpers.upName(a.brawler)) ||
      helpers.upName(a.brawler) === "MAX" ||
      helpers.upName(a.brawler) === "RUFFS"
    );

    if (helpers.isEarlyWallbreak(b) && enemyThrowers.length) {
      allyNotes.push(isRu
        ? `Вскрой стены у ${enemyThrowers.map((e) => helpers.bName(e.brawler)).join("/")} в начале раунда.`
        : `Break walls around ${enemyThrowers.map((e) => helpers.bName(e.brawler)).join("/")} early.`);
    } else if (helpers.isEarlyWallbreak(b) && allyThrower) {
      allyNotes.push(isRu
        ? `Не сломай стены, за которыми играет союзный ${helpers.bName(allyThrower.brawler)}.`
        : `Don't break the cover your ally ${helpers.bName(allyThrower.brawler)} plays behind.`);
    } else if (helpers.isEarlyWallbreak(b) && allySniper && !mt.pureOpen) {
      allyNotes.push(isRu
        ? `Открой стены в центре под прострел для ${helpers.bName(allySniper.brawler)}.`
        : `Open mid walls to create sightlines for ${helpers.bName(allySniper.brawler)}.`);
    } else if (isMeleeStyle(b, helpers) && allyWB && mt.isWalled) {
      allyNotes.push(isRu
        ? `${helpers.bName(allyWB.brawler)} ломает стены — играй агрессивнее, пока укрытия целы.`
        : `${helpers.bName(allyWB.brawler)} breaks walls — make plays while cover still stands.`);
    }

    if (helpers.isHardAntiAggro(b) && enemyDivers.length && allies.some((a) => helpers.isDiveVulnerable(a.brawler))) {
      const vuln = allies.find((a) => helpers.isDiveVulnerable(a.brawler));
      allyNotes.push(isRu
        ? `Прикрывай ${helpers.bName(vuln.brawler)} от заходов ${enemyDivers.map((e) => helpers.bName(e.brawler)).join("/")}.`
        : `Peel ${enemyDivers.map((e) => helpers.bName(e.brawler)).join("/")} off ${helpers.bName(vuln.brawler)}.`);
    }

    if ((myU === "CROW" || myU === "BYRON") && enemyHealers.length) {
      allyNotes.push(isRu
        ? `Держи ${enemyHealers.map((e) => helpers.bName(e.brawler)).join("/")} в яде — режешь им хил.`
        : `Keep ${enemyHealers.map((e) => helpers.bName(e.brawler)).join("/")} poisoned to cut their healing.`);
    }

    if (isMeleeStyle(b, helpers) && allySupport) {
      allyNotes.push(isRu
        ? `Заходи в файт под бафф/хил ${helpers.bName(allySupport.brawler)}.`
        : `Sync your engage with ${helpers.bName(allySupport.brawler)}'s heal/buff.`);
    } else if (b.class === "support" && allies.length) {
      const mainCarry = allies.find((a) => helpers.isTank(a.brawler) || helpers.isDiveAssassin(a.brawler)) || allies[0];
      allyNotes.push(isRu
        ? `Играй в связке с ${helpers.bName(mainCarry.brawler)} — усиливай его заходы.`
        : `Play tight with ${helpers.bName(mainCarry.brawler)} to enable their pushes.`);
    }

    // Режимное напоминание (только 1 короткий факт, если реально влияет на игру)
    if (!allyNotes.length) {
      if (mt.mode === "Heist") {
        allyNotes.push(isRu
          ? (helpers.isHeistDps(b) ? "Каждый выигранный фланг сразу переводи в урон по сейфу." : "Встречай вражеских сейф-дамагеров раньше, чем они дойдут до сейфа.")
          : (helpers.isHeistDps(b) ? "Convert every won lane directly into safe damage." : "Intercept enemy safe-DPS before they reach your safe."));
      } else if (mt.mode === "Bounty") {
        allyNotes.push(isRu ? "Выйдя вперёд по звёздам, сразу уходи в оборону — не отдавай фраги." : "Once ahead on stars, switch to strict defense.");
      } else if (mt.mode === "Knockout") {
        allyNotes.push(isRu ? "Не умирай первым — копи ульту и забирай центр под дым." : "Avoid first death — farm Super cleanly for endgame smoke.");
      } else if (mt.mode === "Hot Zone") {
        allyNotes.push(isRu ? "Держи врагов на входах в зону, не стой вдвоём в круге." : "Hold zone entrances — don't stack two players inside.");
      } else if (mt.mode === "Gem Grab") {
        allyNotes.push(isRu ? "С 6+ гемами отступай заранее; прикрывай носителя на отсчёте." : "Retreat early at 6+ gems and escort the carrier on countdown.");
      } else if (mt.mode === "Brawl Ball") {
        allyNotes.push(isRu ? "Сначала 3v2 по фрагам, потом занос мяча." : "Secure a 3v2 pick first before pushing the ball.");
      }
    }

    if (allyNotes.length) {
      items.push({
        kind: "info",
        label: isRu ? "🤝 По составу" : "🤝 Team & Win-Con",
        text: allyNotes.slice(0, 2).join(" "),
      });
    }

    return { laneTitle, laneSub, items };
  }

  function render(params) {
    const {
      guideEl, ctx, map, item, pb, L, isRu, CDN, helpers, onShowBoard,
    } = params;

    const b = ctx.brawler;
    const mt = helpers.getMapTraits(map);
    const laneInfo = helpers.getLaneInfo(b);
    const clsLabel = L.classes[b.class || "damage_dealer"] || "";
    const scoreCls = item.score >= 78 ? "score-high" : item.score >= 60 ? "score-mid" : "score-low";

    const enemiesList = ctx.enemies.map((e) => e.brawler);
    const alliesList = ctx.allies.map((a) => a.brawler);
    const assignedEnemyObj = helpers.getAssignedLaneEnemy
      ? helpers.getAssignedLaneEnemy(b, alliesList, enemiesList, map)
      : null;

    const assignedId = assignedEnemyObj ? assignedEnemyObj.enemy.id : null;
    const sortedMatchups = [...item.matchupList].sort((a, c) => {
      const aAss = a.enemy.id === assignedId ? 1 : 0;
      const cAss = c.enemy.id === assignedId ? 1 : 0;
      if (aAss !== cAss) return cAss - aAss;
      return c.val - a.val;
    });

    const plan = buildMatchPlan(b, ctx.allies, ctx.enemies, map, mt, sortedMatchups, assignedEnemyObj, laneInfo, isRu, helpers);

    // --- КОМПАКТНАЯ ШАПКА ---
    const hero = document.createElement("div");
    hero.className = "guide-hero";
    const heroMetaParts = [
      clsLabel,
      `${helpers.getTier(b)}-Tier`,
      map ? `${helpers.mName(map)} (${helpers.mMode(map)})` : "",
      pb ? `P${pb.power}` : "",
    ].filter(Boolean);

    hero.innerHTML = `
      <img class="guide-hero-portrait" src="${CDN(b.id)}" alt="${helpers.bName(b)}" />
      <div class="guide-hero-info">
        <div class="guide-hero-top">
          <span class="guide-hero-name">${helpers.bName(b)}</span>
          <span class="guide-pill">${L.mySlotTag} #${ctx.mySlot + 1}</span>
          <span class="guide-pill lane">📍 ${plan.laneTitle}</span>
        </div>
        <div class="guide-hero-sub">${heroMetaParts.join(" · ")}</div>
      </div>
      <div class="guide-hero-actions">
        <div class="guide-score-box">
          <div class="guide-score-val ${scoreCls}">${item.score}%</div>
          <div class="guide-score-lbl">${L.guideScoreLabel}</div>
        </div>
        <button id="guideShowTableBtn" class="btn-chip">${L.showTableBtn}</button>
      </div>
    `;
    guideEl.appendChild(hero);
    hero.querySelector("#guideShowTableBtn").onclick = onShowBoard;

    // --- 3 КОЛОНКИ: ПЛАН | СБОРКА | ПРОТИВ ПИКОВ ВРАГА ---
    const grid = document.createElement("div");
    grid.className = "guide-grid";

    // === КОЛОНКА 1: КОРОТКИЙ ПЛАН НА ЭТОТ МАТЧ ===
    const laneCard = document.createElement("div");
    laneCard.className = "guide-card";
    laneCard.innerHTML = `
      <div class="guide-card-title"><span>📍 ${isRu ? "План на этот матч" : "Match Gameplan"}</span></div>
      <div class="guide-lane-banner">
        <div class="guide-lane-main">${plan.laneTitle}</div>
        ${plan.laneSub ? `<div class="guide-lane-desc">${plan.laneSub}</div>` : ""}
      </div>
      ${plan.items.map((it) => `
        <div class="guide-block ${it.kind}">
          <div class="guide-block-label">${it.label}</div>
          <div class="guide-block-text">${it.text}</div>
        </div>
      `).join("")}
    `;
    grid.appendChild(laneCard);

    // === КОЛОНКА 2: БЫСТРЫЙ ЧЕКЛИСТ СБОРКИ (2 СЕКУНДЫ) ===
    const loadoutCard = document.createElement("div");
    loadoutCard.className = "guide-card";
    const la = item.loadoutAdvice;
    const ownsByName = (arr, name) => {
      if (!pb || !name) return null;
      const target = helpers.norm(name);
      return (arr || []).some((x) => helpers.norm(x.name) === target);
    };
    const ownTagHtml = (owned) => {
      if (owned === null) return "";
      return `<span class="loadout-own ${owned ? "ok" : "miss"}">${owned ? L.guideOwned : L.guideMissing}</span>`;
    };

    let loadoutRowsHtml = "";
    if (la && la.gadget) {
      const ownG = ownsByName(pb?.gadgets, la.gadget.name);
      const infoG = explainSituationalSlot(la.gadget, "gadget", b, enemiesList, ctx.missingEnemies, isRu, helpers);
      loadoutRowsHtml += `
        <div class="loadout-row">
          <div class="loadout-dot gadget"></div>
          <div class="loadout-body">
            <div class="loadout-head">
              <span class="loadout-kind">${L.loadoutGadget}</span>
              ${ownTagHtml(ownG)}
            </div>
            <div class="loadout-val">${la.gadget.name}</div>
            ${infoG.tag ? `<div class="loadout-why">${infoG.tag}</div>` : ""}
            ${infoG.swapHint ? `<div class="loadout-swap">⇄ ${infoG.swapHint}</div>` : ""}
          </div>
        </div>
      `;
    }
    if (la && la.starPower) {
      const ownSP = ownsByName(pb?.starPowers, la.starPower.name);
      const infoSP = explainSituationalSlot(la.starPower, "starPower", b, enemiesList, ctx.missingEnemies, isRu, helpers);
      loadoutRowsHtml += `
        <div class="loadout-row">
          <div class="loadout-dot sp"></div>
          <div class="loadout-body">
            <div class="loadout-head">
              <span class="loadout-kind">${L.loadoutSP}</span>
              ${ownTagHtml(ownSP)}
            </div>
            <div class="loadout-val">${la.starPower.name}</div>
            ${infoSP.tag ? `<div class="loadout-why">${infoSP.tag}</div>` : ""}
            ${infoSP.swapHint ? `<div class="loadout-swap">⇄ ${infoSP.swapHint}</div>` : ""}
          </div>
        </div>
      `;
    }
    if (la && la.gears && la.gears.length) {
      const ownAllGears = pb ? la.gears.every((gn) => ownsByName(pb.gears, gn)) : null;
      const gTag = buildShortGearTag(la.gears, b, mt, isRu);
      loadoutRowsHtml += `
        <div class="loadout-row">
          <div class="loadout-dot gears"></div>
          <div class="loadout-body">
            <div class="loadout-head">
              <span class="loadout-kind">${L.loadoutGears}</span>
              ${ownTagHtml(ownAllGears)}
            </div>
            <div class="loadout-val">${la.gears.join(" + ")}</div>
            ${gTag ? `<div class="loadout-why">${gTag}</div>` : ""}
          </div>
        </div>
      `;
    }
    if (b.hasHypercharge) {
      const ownHC = pb ? (pb.hyperCharges || []).length > 0 : null;
      loadoutRowsHtml += `
        <div class="loadout-row compact-hc">
          <div class="loadout-dot hc"></div>
          <div class="loadout-body">
            <div class="loadout-head">
              <span class="loadout-kind">${L.loadoutHC}</span>
              ${ownTagHtml(ownHC)}
            </div>
          </div>
        </div>
      `;
    }

    loadoutCard.innerHTML = `
      <div class="guide-card-title"><span>🛠 ${L.guideLoadoutCard}</span></div>
      <div class="loadout-items">${loadoutRowsHtml}</div>
    `;
    grid.appendChild(loadoutCard);

    // === КОЛОНКА 3: КОНТРПЛЕЙ ПРОТИВ КАЖДОГО ПИКА ВРАГА ===
    const matchupCard = document.createElement("div");
    matchupCard.className = "guide-card";

    let enemiesHtml = "";
    if (!sortedMatchups.length) {
      enemiesHtml = `<div class="matchup-pending">${L.guideNoEnemiesYet}</div>`;
    } else {
      for (const m of sortedMatchups) {
        const isAssigned = m.enemy.id === assignedId && sortedMatchups.length >= 2;
        const kind = m.val >= 5 ? "good" : m.val <= -6 ? "warn" : "even";
        const tagText = kind === "good" ? `⚔ ${L.guideDuel}` : kind === "warn" ? `👀 ${L.guideWatch}` : `⚖ ${L.guideEven}`;
        const reason = buildEnemyLineAdvice(b, m.enemy, m.val, isRu, helpers);
        enemiesHtml += `
          <div class="matchup-item ${kind}${isAssigned ? " is-lane-target" : ""}">
            <img class="matchup-portrait" src="${CDN(m.enemy.id)}" alt="${helpers.bName(m.enemy)}" />
            <div class="matchup-info">
              <div class="matchup-head">
                <span class="matchup-name">${helpers.bName(m.enemy)}</span>
                <span class="matchup-tags-wrap">
                  ${isAssigned ? `<span class="matchup-tag lane-target">🎯 ${isRu ? "Цель" : "Target"}</span>` : ""}
                  <span class="matchup-tag ${kind}">${tagText}</span>
                </span>
              </div>
              <div class="matchup-reason">${reason}</div>
            </div>
          </div>
        `;
      }
      if (ctx.missingEnemies > 0) {
        enemiesHtml += `<div class="matchup-pending">${L.guideWaitingEnemies(ctx.missingEnemies)}</div>`;
      }
    }

    matchupCard.innerHTML = `
      <div class="guide-card-title"><span>⚔ ${isRu ? "Против пиков врага" : "Vs Enemy Picks"}</span></div>
      <div class="matchup-list">${enemiesHtml}</div>
    `;
    grid.appendChild(matchupCard);

    guideEl.appendChild(grid);
  }

  window.BS_GUIDE = {
    render,
    ENEMY_VS,
  };
})();
