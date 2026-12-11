-- Inyección / Actualización de Catálogo Interactivo de Expediciones para Expedition Minca
-- Evento ID: 63a304f1-fa0b-477c-bd48-a88526d29c60
-- Total expediciones: 20 (validadas contra PDF ES/COP 2024 y PDF EN/USD 2024)

UPDATE public.eventos
SET metadata_hospedaje = jsonb_set(
  COALESCE(metadata_hospedaje, '{}'::jsonb),
  '{expediciones_data}',
  '{
  "categorias": [
    {
      "id": "birdwatching",
      "icono": "🦜",
      "titulos": {
        "de": "Vogelbeobachtung",
        "en": "Scientific Birdwatching",
        "es": "Birdwatching Científico",
        "fr": "Observation d''Oiseaux"
      }
    },
    {
      "id": "trekking",
      "icono": "🥾",
      "titulos": {
        "de": "Trekking & Wasserfälle",
        "en": "Trekking & Waterfalls",
        "es": "Trekking & Cascadas",
        "fr": "Randonnée & Cascades"
      }
    },
    {
      "id": "multidia",
      "icono": "🏔️",
      "titulos": {
        "de": "Hochgebirge & Kultur",
        "en": "High Sierra & Culture",
        "es": "Alta Montaña & Cultura",
        "fr": "Haute Montagne & Culture"
      }
    },
    {
      "id": "aventura_4x4",
      "icono": "🚙",
      "titulos": {
        "de": "4x4, MTB & Canyoning",
        "en": "4x4, MTB & Canyoning",
        "es": "4x4, MTB & Canyoning",
        "fr": "4x4, VTT & Canyoning"
      }
    }
  ],
  "expediciones": [
    {
      "id": "birding-minca-650",
      "altitud": "650 msnm",
      "incluye": {
        "de": [
          "Vollkaskoversicherung",
          "Ferngläser",
          "Spezialisierter Guide",
          "Heißgetränk & Snack",
          "Eintritt Farm El Turpial"
        ],
        "en": [
          "All-risk insurance",
          "Binoculars",
          "Specialized guide",
          "Hot drink & snack",
          "El Turpial Farm entrance"
        ],
        "es": [
          "Seguro todo riesgo",
          "Binoculares",
          "Guía especializado",
          "Bebida caliente y refrigerio",
          "Entrada Finca El Turpial"
        ],
        "fr": [
          "Assurance tous risques",
          "Jumelles",
          "Guide spécialisé",
          "Boisson chaude et collation",
          "Entrée Ferme El Turpial"
        ]
      },
      "resumen": {
        "de": "Geführter Morgenspaziergang zur Beobachtung heimischer Vögel, Kolibris und Wald-Ökosysteme.",
        "en": "Interpretive morning walk ideal for spotting local birds, hummingbirds, and forest micro-ecosystems.",
        "es": "Caminata interpretativa ideal para iniciarse en la observación de aves, colibríes y microecosistemas con pausa de conexión natural.",
        "fr": "Balade interprétative matinale idéale pour observer les oiseaux locaux, colibris et micro-écosystèmes."
      },
      "titulos": {
        "de": "Vogelbeobachtung rund um Minca (Farm El Turpial)",
        "en": "Birdwatching Surrounding Minca (El Turpial Farm)",
        "es": "Avistamiento de Aves Alrededores de Minca (Finca El Turpial)",
        "fr": "Observation d''Oiseaux autour de Minca (Ferme El Turpial)"
      },
      "duracion": {
        "de": "3 Stunden",
        "en": "3 hours",
        "es": "3 horas",
        "fr": "3 heures"
      },
      "destacado": false,
      "queLlevar": {
        "de": [
          "Bequeme Kleidung in Erdtönen",
          "Griffige Schuhe",
          "Natürliches Mückenspray",
          "Wasser"
        ],
        "en": [
          "Earth-toned comfortable clothes",
          "Grip shoes",
          "Natural repellent",
          "Water"
        ],
        "es": [
          "Ropa cómoda tonos tierra",
          "Calzado con buen agarre",
          "Repelente natural",
          "Agua"
        ],
        "fr": [
          "Vêtements confortables tons terre",
          "Chaussures adhérentes",
          "Répulsif naturel",
          "Eau"
        ]
      },
      "dificultad": "baja",
      "itinerario": [
        {
          "hora": "06:00 AM",
          "titulo": {
            "de": "Treffpunkt & Begrüßung",
            "en": "Meeting & Welcome",
            "es": "Encuentro y Bienvenida",
            "fr": "Rendez-vous et Accueil"
          },
          "detalle": {
            "de": "Treffen im Büro Expedition Minca und Einführung in die Ferngläser.",
            "en": "Check-in at Expedition Minca office and binocular tips.",
            "es": "Registro en oficina Expedition Minca e introducción al uso de binoculares.",
            "fr": "Enregistrement au bureau Expedition Minca et conseils jumelles."
          }
        },
        {
          "hora": "06:15 AM",
          "titulo": {
            "de": "Pfad & Sinnes-Aussichtspunkt",
            "en": "Trail & Sensory Viewpoint",
            "es": "Sendero y Mirador Sensorial",
            "fr": "Sentier et Belvédère Sensoriel"
          },
          "detalle": {
            "de": "Beobachtung von Vögeln, Fröschen, Schmetterlingen und Naturpause.",
            "en": "Spotting birds, frogs, butterflies, and a mindful nature pause.",
            "es": "Avistamiento de aves, ranas, mariposas y pausa breve de conexión con la montaña.",
            "fr": "Observation d''oiseaux, grenouilles, papillons et pause nature."
          }
        },
        {
          "hora": "08:00 AM",
          "titulo": {
            "de": "Farm El Turpial bei Doña Flor",
            "en": "El Turpial Farm with Doña Flor",
            "es": "Finca El Turpial con Doña Flor",
            "fr": "Ferme El Turpial avec Doña Flor"
          },
          "detalle": {
            "de": "Begrüßungsgetränk und Rundgang bei den Kolibri-Futterstellen.",
            "en": "Welcome hot drink and circuit around hummingbird feeders.",
            "es": "Bebida caliente de bienvenida y recorrido por bebederos de colibríes.",
            "fr": "Boisson chaude de bienvenue et circuit autour des colibris."
          }
        },
        {
          "hora": "09:00 AM",
          "titulo": {
            "de": "Rückkehr nach Minca",
            "en": "Return to Minca",
            "es": "Regreso a Minca",
            "fr": "Retour à Minca"
          },
          "detalle": {
            "de": "Ankunft am Hauptbüro in Minca.",
            "en": "Arrival back at the main office in Minca.",
            "es": "Llegada a la oficina principal en el centro de Minca.",
            "fr": "Arrivée au bureau principal à Minca."
          }
        }
      ],
      "preciosCOP": {
        "pax1": 100000
      },
      "preciosUSD": {
        "pax1": 30
      },
      "tipoTarifa": "por_persona",
      "categoriaId": "birdwatching"
    },
    {
      "id": "birding-endemics-1200",
      "altitud": "1.200 msnm",
      "incluye": {
        "de": [
          "4x4-Transfer hin & zurück",
          "Frühstück & Snack",
          "Ferngläser",
          "Spezialisierter Guide",
          "Vollkaskoversicherung"
        ],
        "en": [
          "Round-trip 4x4 transport",
          "Breakfast & snack",
          "Binoculars",
          "Specialist guide",
          "All-risk insurance"
        ],
        "es": [
          "Transporte 4x4 ida y vuelta",
          "Desayuno y snack",
          "Binoculares",
          "Guía especialista",
          "Seguro todo riesgo"
        ],
        "fr": [
          "Transport 4x4 A/R",
          "Petit-déjeuner et snack",
          "Jumelles",
          "Guide spécialiste",
          "Assurance tous risques"
        ]
      },
      "resumen": {
        "de": "4x4-Fahrt zu Schattenkaffee-Plantagen auf der Suche nach endemischen Sierra-Nevada-Arten.",
        "en": "4x4 ascent to shade-grown coffee farms searching for endemics like Santa Marta Foliage-gleaner, Antbird, and Tapaculo.",
        "es": "Ascenso en 4x4 a cafetales de sombra para buscar especies endémicas como Santa Marta Foliage-gleaner, Antbird y Tapaculo.",
        "fr": "Montée en 4x4 vers les caféiers d''ombre à la recherche d''espèces endémiques de la Sierra Nevada."
      },
      "titulos": {
        "de": "Endemische Vögel & Kaffeeplantagen in El Campano (1.200 m)",
        "en": "Endemic Birds & Coffee Plantations at El Campano (1,200 m)",
        "es": "Aves Endémicas y Cafetales en El Campano (1.200 msnm)",
        "fr": "Oiseaux Endémiques et Caféiers à El Campano (1 200 m)"
      },
      "duracion": {
        "de": "5 Stunden",
        "en": "5 hours",
        "es": "5 horas",
        "fr": "5 heures"
      },
      "destacado": false,
      "dificultad": "baja",
      "itinerario": [
        {
          "hora": "05:45 AM",
          "titulo": {
            "de": "4x4-Abfahrt nach El Campano",
            "en": "4x4 Departure to El Campano",
            "es": "Salida en 4x4 hacia El Campano",
            "fr": "Départ 4x4 vers El Campano"
          },
          "detalle": {
            "de": "Treffen im Büro und Fahrt auf 1.200 m Höhe.",
            "en": "Meet at Expedition Minca office and drive up to 1,200 m.a.s.l.",
            "es": "Encuentro en oficina Expedition Minca y ascenso hasta 1.200 msnm.",
            "fr": "Rendez-vous au bureau et montée jusqu''à 1 200 m d''altitude."
          }
        },
        {
          "hora": "06:15 AM",
          "titulo": {
            "de": "3 Stunden Endemische Vogelbeobachtung",
            "en": "3-Hour Endemic Birding",
            "es": "3 Horas de Avistamiento Endémico",
            "fr": "3 Heures d''Observation Endémique"
          },
          "detalle": {
            "de": "Suche nach Santa Marta Brushfinch, Tapaculo, Antbird und Foliage-gleaner.",
            "en": "Searching for Santa Marta Brushfinch, Tapaculo, Antbird, and Foliage-gleaner.",
            "es": "Búsqueda de Santa Marta Brushfinch, Tapaculo, Antbird y Foliage-gleaner entre cafetales.",
            "fr": "Recherche de Santa Marta Brushfinch, Tapaculo, Antbird et Foliage-gleaner."
          }
        },
        {
          "hora": "09:30 AM",
          "titulo": {
            "de": "Bauernfrühstück",
            "en": "Countryside Breakfast",
            "es": "Desayuno Campestre",
            "fr": "Petit-déjeuner Champêtre"
          },
          "detalle": {
            "de": "Traditionelles Frühstück mit Bergkaffee und Panoramablick.",
            "en": "Traditional breakfast with mountain coffee and scenic views.",
            "es": "Desayuno típico con café de altura y vista panorámica.",
            "fr": "Petit-déjeuner traditionnel avec café de montagne."
          }
        },
        {
          "hora": "10:30 AM",
          "titulo": {
            "de": "Rückkehr nach Minca",
            "en": "Return to Minca",
            "es": "Regreso a Minca",
            "fr": "Retour à Minca"
          },
          "detalle": {
            "de": "4x4-Rückfahrt zum Büro in Minca.",
            "en": "4x4 descent back to Minca office.",
            "es": "Descenso en 4x4 hasta la oficina en Minca.",
            "fr": "Descente en 4x4 jusqu''au bureau à Minca."
          }
        }
      ],
      "preciosCOP": {
        "pax1": 500000,
        "pax2": 700000,
        "pax3": 900000,
        "pax4": 1000000
      },
      "preciosUSD": {
        "pax1": 121,
        "pax2": 170,
        "pax3": 218,
        "pax4": 242
      },
      "tipoTarifa": "escalonada_grupo",
      "categoriaId": "birdwatching"
    },
    {
      "id": "birding-photography-miramar",
      "altitud": "1.600 msnm",
      "incluye": {
        "de": [
          "4x4-Transfer",
          "Eintritt Futterstellen Miramar II",
          "Frühstück",
          "Kaffee & Snacks",
          "Experten-Guide",
          "Vollkaskoversicherung"
        ],
        "en": [
          "4x4 transport",
          "Miramar II feeders entrance",
          "Breakfast",
          "Coffee & snacks",
          "Expert guide",
          "All-risk insurance"
        ],
        "es": [
          "Transporte 4x4",
          "Entrada comederos Miramar II",
          "Desayuno",
          "Café y snacks",
          "Guía experto",
          "Seguro todo riesgo"
        ],
        "fr": [
          "Transport 4x4",
          "Entrée mangeoires Miramar II",
          "Petit-déjeuner",
          "Café et snacks",
          "Guide expert",
          "Assurance tous risques"
        ]
      },
      "resumen": {
        "de": "Privilegierter Zugang zu seit 30 Jahren aktiven Futterstellen auf der Farm Miramar II und dem Kolibri-Balkon.",
        "en": "Privileged access to 30-year-old active bird feeders at Miramar II Farm plus La Casona''s famous hummingbird balcony.",
        "es": "Acceso privilegiado a comederos activos desde hace 30 años en Finca Miramar II y el famoso balcón de colibríes de La Casona.",
        "fr": "Accès privilégié aux mangeoires actives depuis 30 ans à la ferme Miramar II et au balcon des colibris."
      },
      "titulos": {
        "de": "Spezialisierte Vogelfotografie-Tour (Farm Miramar II)",
        "en": "Specialized Bird Photography Tour (Miramar II Farm & La Casona)",
        "es": "Tour Especializado de Fotografía de Aves (Finca Miramar II & La Casona)",
        "fr": "Tour Spécialisé Photographie d''Oiseaux (Ferme Miramar II)"
      },
      "duracion": {
        "de": "6 Stunden",
        "en": "6 hours",
        "es": "6 horas",
        "fr": "6 heures"
      },
      "destacado": true,
      "dificultad": "baja",
      "itinerario": [
        {
          "hora": "05:00 AM",
          "titulo": {
            "de": "4x4-Auffahrt auf 1.600 m",
            "en": "4x4 Ascent to 1,600 m.a.s.l.",
            "es": "Ascenso 4x4 hasta 1.600 msnm",
            "fr": "Montée 4x4 à 1 600 m"
          },
          "detalle": {
            "de": "Abfahrt von Minca in die obere Kaffeezone.",
            "en": "Departure from Minca toward the upper coffee belt.",
            "es": "Salida desde Minca rumbo a la zona alta cafetera.",
            "fr": "Départ de Minca vers la haute zone caféière."
          }
        },
        {
          "hora": "06:15 AM",
          "titulo": {
            "de": "Begrüßungskaffee auf Farm Miramar II",
            "en": "Welcome Coffee at Miramar II Farm",
            "es": "Café de Bienvenida en Finca Miramar II",
            "fr": "Café de Bienvenue à Miramar II"
          },
          "detalle": {
            "de": "Verkostung mit lokalen Bauern und Vorbereitung der Kameraausrüstung.",
            "en": "Tasting with local farmers and camera gear setup.",
            "es": "Degustación con productores locales y preparación de equipo fotográfico.",
            "fr": "Dégustation avec les producteurs locaux et préparation photo."
          }
        },
        {
          "hora": "07:00 AM",
          "titulo": {
            "de": "Fotosession an historischen Futterstellen",
            "en": "Historic Feeders Photo Session",
            "es": "Sesión en Comederos Históricos (Don José Ortiz)",
            "fr": "Session Photo aux Mangeoires Historiques"
          },
          "detalle": {
            "de": "Nahaufnahmen von Santa Marta Woodstar, Blue-naped Chlorophonia und Tapaculo.",
            "en": "Close-range photography of Santa Marta Woodstar, Blue-naped Chlorophonia, and Tapaculo.",
            "es": "Fotografía a corta distancia de Santa Marta Woodstar, Blue-naped Chlorophonia y Tapaculo.",
            "fr": "Photographie rapprochée de Santa Marta Woodstar et Blue-naped Chlorophonia."
          }
        },
        {
          "hora": "10:30 AM",
          "titulo": {
            "de": "La Casona Kolibri-Balkon & Frühstück",
            "en": "La Casona Hummingbird Balcony & Meal",
            "es": "Balcón de Colibríes en La Casona & Desayuno",
            "fr": "Balcon des Colibris La Casona & Repas"
          },
          "detalle": {
            "de": "Beobachtung von über 5 Kolibri-Arten vor der Rückkehr nach Minca.",
            "en": "Spot over 5 hummingbird species before returning to Minca.",
            "es": "Observación de más de 5 especies de colibríes antes de retornar a Minca.",
            "fr": "Observation de plus de 5 espèces de colibris avant le retour."
          }
        }
      ],
      "preciosCOP": {
        "pax1": 700000,
        "pax2": 1000000,
        "pax3": 1200000,
        "pax4": 1400000
      },
      "preciosUSD": {
        "pax1": 200,
        "pax2": 250,
        "pax3": 300,
        "pax4": 350
      },
      "tipoTarifa": "escalonada_grupo",
      "categoriaId": "birdwatching"
    },
    {
      "id": "birding-cerro-kennedy-2800",
      "altitud": "2.800 msnm",
      "incluye": {
        "de": [
          "4x4-Transfer",
          "Frühstück & Mittagessen",
          "Eintritt Futterstellen",
          "Ferngläser",
          "Spezialisierter Guide",
          "Vollkaskoversicherung"
        ],
        "en": [
          "4x4 transport",
          "Breakfast & Lunch",
          "Bird feeder entrance",
          "Binoculars",
          "Specialized guide",
          "All-risk insurance"
        ],
        "es": [
          "Transporte 4x4",
          "Desayuno y Almuerzo",
          "Entrada a comederos",
          "Binoculares",
          "Guía especializado",
          "Seguro todo riesgo"
        ],
        "fr": [
          "Transport 4x4",
          "Petit-déjeuner et Déjeuner",
          "Entrée mangeoires",
          "Jumelles",
          "Guide spécialisé",
          "Assurance tous risques"
        ]
      },
      "resumen": {
        "de": "Unsere Flaggschiff-Expedition: Sonnenaufgang vor dem Pico Colón (5.775 m) und Nebelwald-Endemiten.",
        "en": "Our flagship expedition: sunrise facing Pico Colón (5,775 m) and high-altitude cloud forest endemic birding.",
        "es": "La expedición estrella: amanecer frente al Pico Colón (5.775 msnm) y avistamiento de aves endémicas de bosque nublado.",
        "fr": "Notre expédition phare : lever du soleil face au Pic Colón (5 775 m) et oiseaux endémiques."
      },
      "titulos": {
        "de": "Cerro Kennedy Endemik-Tour & Schneegipfel (2.800 m)",
        "en": "Cerro Kennedy Endemic Tour & Snow-Capped Peaks (2,800 m)",
        "es": "Cerro Kennedy Endemic Tour & Vista Picos Nevados (2.800 msnm)",
        "fr": "Tour Endémique Cerro Kennedy & Pics Enneigés (2 800 m)"
      },
      "duracion": {
        "de": "8-10 Stunden",
        "en": "8-10 hours",
        "es": "8-10 horas",
        "fr": "8-10 heures"
      },
      "destacado": true,
      "dificultad": "media",
      "itinerario": [
        {
          "hora": "04:00 AM",
          "titulo": {
            "de": "4x4-Abfahrt ab Minca",
            "en": "4x4 Departure from Minca",
            "es": "Salida en 4x4 desde Minca",
            "fr": "Départ en 4x4 de Minca"
          },
          "detalle": {
            "de": "Fahrt vor Morgengrauen von 650 m auf 2.800 m Höhe.",
            "en": "Pre-dawn drive ascending from 650 m to 2,800 m.a.s.l.",
            "es": "Ascenso nocturno desde 650 msnm hasta los 2.800 msnm.",
            "fr": "Montée avant l''aube de 650 m à 2 800 m d''altitude."
          }
        },
        {
          "hora": "06:00 AM",
          "titulo": {
            "de": "Sonnenaufgang vor dem Pico Colón",
            "en": "Sunrise Facing Pico Colón (5,775 m)",
            "es": "Amanecer frente al Pico Colón (Gonawindúa)",
            "fr": "Lever du Soleil face au Pic Colón"
          },
          "detalle": {
            "de": "Freier Blick auf die Schneegipfel mit heißer Erfrischung.",
            "en": "Clear views of the snow-capped peaks just 47 km from the sea with hot refreshments.",
            "es": "Vista despejada a los picos nevados a 47 km en línea recta del mar con refrigerio caliente.",
            "fr": "Vue dégagée sur les sommets enneigés avec boisson chaude."
          }
        },
        {
          "hora": "07:00 AM",
          "titulo": {
            "de": "Beobachtung weltweit einzigartiger Vögel",
            "en": "World-Unique Endemic Birding",
            "es": "Avistamiento de Aves Únicas en el Mundo",
            "fr": "Observation d''Oiseaux Uniques au Monde"
          },
          "detalle": {
            "de": "Suche nach Santa Marta Parakeet und Black-cheeked Mountain Tanager.",
            "en": "Spotting Santa Marta Parakeet, Black-cheeked Mountain Tanager, and White-tailed Starfrontlet.",
            "es": "Búsqueda de Santa Marta Parakeet, Black-cheeked Mountain Tanager y White-tailed Starfrontlet.",
            "fr": "Recherche de Santa Marta Parakeet et Black-cheeked Mountain Tanager."
          }
        },
        {
          "hora": "11:00 AM",
          "titulo": {
            "de": "Abfahrt mit Hotspots & Aussichtspunkt La Y",
            "en": "Downhill Hotspots & La Y Viewpoint",
            "es": "Descenso con Paradas en Hotspots & Mirador La Y",
            "fr": "Descente par les Hotspots & Mirador La Y"
          },
          "detalle": {
            "de": "Stopps an Vogellodges und Blick auf die Lagune und das Karibische Meer.",
            "en": "Stops at birding lodges plus simultaneous views of the Ciénaga swamp and Caribbean Sea.",
            "es": "Paradas en reservas de aves y panorámica simultánea de la Ciénaga y el Mar Caribe.",
            "fr": "Arrêts dans deux réserves et vue sur la lagune et la mer des Caraïbes."
          }
        },
        {
          "hora": "02:00 PM",
          "titulo": {
            "de": "Ankunft in Minca",
            "en": "Arrival in Minca",
            "es": "Llegada a Minca",
            "fr": "Arrivée à Minca"
          },
          "detalle": {
            "de": "Abschluss der Expedition im Hauptbüro.",
            "en": "Expedition wrap-up at the main office.",
            "es": "Cierre de la expedición en la oficina principal.",
            "fr": "Fin de l''expédition au bureau principal."
          }
        }
      ],
      "preciosCOP": {
        "pax1": 1000000,
        "pax2": 1500000,
        "pax3": 1800000,
        "pax4": 2000000
      },
      "preciosUSD": {
        "pax1": 242,
        "pax2": 363,
        "pax3": 436,
        "pax4": 483
      },
      "tipoTarifa": "escalonada_grupo",
      "categoriaId": "birdwatching"
    },
    {
      "id": "birding-trekking-jaguar",
      "altitud": "1.600 msnm",
      "incluye": {
        "de": [
          "4x4-Transfer",
          "Eintritte",
          "Ferngläser",
          "Spezialisierter Guide",
          "Mittagessen, Snacks & Wasser",
          "Vollkaskoversicherung"
        ],
        "en": [
          "4x4 transport",
          "Entrance fees",
          "Binoculars",
          "Specialized guide",
          "Lunch, snacks & hydration",
          "All-risk insurance"
        ],
        "es": [
          "Transporte 4x4",
          "Entradas",
          "Binoculares",
          "Guía especializado",
          "Almuerzo, snacks e hidratación",
          "Seguro todo riesgo"
        ],
        "fr": [
          "Transport 4x4",
          "Entrées",
          "Jumelles",
          "Guide spécialisé",
          "Déjeuner, snacks et hydratation",
          "Assurance tous risques"
        ]
      },
      "resumen": {
        "de": "Kombiniert morgendliche Vogelbeobachtung mit einer Wanderung zum majestätischen 60-Meter-Jaguar-Wasserfall.",
        "en": "Combines morning birding toward Central Córdoba with a scenic trek to the majestic 60-meter Jaguar Waterfall.",
        "es": "Combina observación matutina de aves rumbo a Central Córdoba con caminata hasta la imponente caída de agua de más de 60 metros.",
        "fr": "Combine observation matinale des oiseaux et randonnée jusqu''à la cascade du Jaguar de plus de 60 mètres."
      },
      "titulos": {
        "de": "Vogelbeobachtung & Trekking zum Jaguar-Wasserfall (60m)",
        "en": "Birdwatching & Trekking to Jaguar Waterfall (60m)",
        "es": "Avistamiento de Aves & Trekking Cascada del Jaguar (60m)",
        "fr": "Observation d''Oiseaux & Trek Cascade du Jaguar (60m)"
      },
      "duracion": {
        "de": "10 Stunden",
        "en": "10 hours",
        "es": "10 horas",
        "fr": "10 heures"
      },
      "destacado": false,
      "dificultad": "media",
      "itinerario": [
        {
          "hora": "05:45 AM",
          "titulo": {
            "de": "Check-in & Abfahrt",
            "en": "Check-in & Departure",
            "es": "Registro y Salida",
            "fr": "Enregistrement et Départ"
          },
          "detalle": {
            "de": "Treffen im Büro und Transfer Richtung Central Córdoba.",
            "en": "Meet at Expedition Minca office and transfer toward Central Córdoba.",
            "es": "Encuentro en oficina Expedition Minca y desplazamiento hacia Central Córdoba.",
            "fr": "Rendez-vous au bureau et départ vers Central Córdoba."
          }
        },
        {
          "hora": "06:30 AM",
          "titulo": {
            "de": "Vogelbeobachtung unterwegs",
            "en": "En-Route Birdwatching",
            "es": "Avistamiento de Aves en Ruta",
            "fr": "Observation d''Oiseaux en Route"
          },
          "detalle": {
            "de": "Vogelbeobachtung bis zum Startpunkt des Wanderwegs.",
            "en": "Birding walk up to the trailhead warm-up point.",
            "es": "Recorrido ornitológico hasta el punto de inicio del sendero.",
            "fr": "Parcours ornithologique jusqu''au départ du sentier."
          }
        },
        {
          "hora": "10:00 AM",
          "titulo": {
            "de": "Jaguar-Wasserfall & Erfrischungsbad",
            "en": "Jaguar Waterfall & Refreshing Swim",
            "es": "Cascada del Jaguar & Baño Energético",
            "fr": "Cascade du Jaguar & Baignade"
          },
          "detalle": {
            "de": "Ankunft am 60m-Wasserfall, Snack und Bad im Gebirgswasser.",
            "en": "Arrive at the 60m+ waterfall, enjoy snacks, and swim in Sierra waters.",
            "es": "Llegada a la cascada de +60 metros, snack y baño en aguas de la Sierra.",
            "fr": "Arrivée à la cascade de +60 m, collation et baignade."
          }
        },
        {
          "hora": "02:00 PM",
          "titulo": {
            "de": "Mittagessen in Minca & Abschluss",
            "en": "Lunch in Minca & Wrap-up",
            "es": "Almuerzo en Minca & Cierre",
            "fr": "Déjeuner à Minca & Clôture"
          },
          "detalle": {
            "de": "4x4-Rückfahrt, Mittagessen (vegane Option möglich), Ende um 16:00 Uhr.",
            "en": "4x4 return, lunch (vegan option available), finishing at 4:00 PM.",
            "es": "Retorno en 4x4, almuerzo (opción vegana disponible) y cierre a las 4:00 PM.",
            "fr": "Retour en 4x4, déjeuner (option végane) et fin à 16h00."
          }
        }
      ],
      "preciosCOP": {
        "pax1": 300000,
        "pax2": 540000,
        "pax3": 750000,
        "pax4": 920000
      },
      "preciosUSD": {
        "pax1": 75,
        "pax2": 133,
        "pax3": 182,
        "pax4": 222
      },
      "tipoTarifa": "escalonada_grupo",
      "categoriaId": "birdwatching"
    },
    {
      "id": "trekking-marinka-sierra-minca",
      "altitud": "650 - 1.100 msnm",
      "incluye": {
        "de": [
          "Transfer ab/bis Minca",
          "Eintritte Marinka & Sierra Minca",
          "Begrüßungscocktail",
          "Pool- & Aussichtspunktzugang",
          "Guide & Versicherung"
        ],
        "en": [
          "Round-trip transport from Minca",
          "Marinka & Sierra Minca entries",
          "Welcome cocktail",
          "Pool & viewpoints access",
          "Guide & insurance"
        ],
        "es": [
          "Transporte desde/hacia Minca",
          "Entradas Marinka y Sierra Minca",
          "Cóctel de bienvenida",
          "Acceso piscina y miradores",
          "Guía y seguro"
        ],
        "fr": [
          "Transport A/R depuis Minca",
          "Entrées Marinka et Sierra Minca",
          "Cocktail de bienvenue",
          "Accès piscine et belvédères",
          "Guide et assurance"
        ]
      },
      "resumen": {
        "de": "Nachmittagsbad an den Marinka-Wasserfällen, Wanderung durch Kaffeeplantagen und Sonnenuntergang mit Cocktail in Sierra Minca.",
        "en": "Afternoon swim at Marinka''s twin waterfalls, hike through coffee farms, and sunset with a welcome cocktail & pool at Sierra Minca.",
        "es": "Tarde de baño en las dos caídas de Cascada Marinka, caminata entre cafetales y atardecer con cóctel y piscina en Sierra Minca.",
        "fr": "Baignade aux cascades Marinka, randonnée dans les caféiers et coucher de soleil avec cocktail à Sierra Minca."
      },
      "titulos": {
        "de": "Marinka-Wasserfall-Trek & Sonnenuntergang in Sierra Minca",
        "en": "Marinka Waterfall Trek & Sunset at Sierra Minca",
        "es": "Trekking Cascada Marinka & Atardecer en Sierra Minca",
        "fr": "Trek Cascade Marinka & Coucher de Soleil à Sierra Minca"
      },
      "duracion": {
        "de": "6 Stunden",
        "en": "6 hours",
        "es": "6 horas",
        "fr": "6 heures"
      },
      "destacado": true,
      "dificultad": "media",
      "itinerario": [
        {
          "hora": "02:00 PM",
          "titulo": {
            "de": "Treffpunkt & Fahrt nach Marinka",
            "en": "Meetup & Transfer to Marinka",
            "es": "Encuentro y Salida a Marinka",
            "fr": "Rendez-vous et Départ vers Marinka"
          },
          "detalle": {
            "de": "Abfahrt vom Büro Expedition Minca zum Marinka-Wasserfall.",
            "en": "Departure from Expedition Minca office to Marinka Waterfall.",
            "es": "Salida desde oficina Expedition Minca hacia Cascada Marinka.",
            "fr": "Départ du bureau Expedition Minca vers la cascade Marinka."
          }
        },
        {
          "hora": "02:30 PM",
          "titulo": {
            "de": "Baden im Marinka-Wasserfall",
            "en": "Swim at Marinka Waterfall",
            "es": "Baño en Cascada Marinka",
            "fr": "Baignade à la Cascade Marinka"
          },
          "detalle": {
            "de": "Zeit zum Baden im klaren Wasser und Kaffee vor dem Wasserfall.",
            "en": "Free time to swim in crystal waters and enjoy a coffee facing the falls.",
            "es": "Tiempo libre para disfrutar las aguas cristalinas y tomar un café frente a la cascada.",
            "fr": "Temps libre pour la baignade et café face à la cascade."
          }
        },
        {
          "hora": "03:40 PM",
          "titulo": {
            "de": "Wanderung durch Kaffeeplantagen nach Sierra Minca",
            "en": "Coffee Trail Hike to Sierra Minca",
            "es": "Trekking entre Cafetales hacia Sierra Minca",
            "fr": "Randonnée dans les Caféiers vers Sierra Minca"
          },
          "detalle": {
            "de": "Malerische Wanderung vorbei an Bächen und Kaffeeplantagen.",
            "en": "Scenic hike crossing mountain streams and coffee plantations.",
            "es": "Caminata escénica cruzando quebradas y cultivos de café.",
            "fr": "Randonnée panoramique à travers ruisseaux et plantations."
          }
        },
        {
          "hora": "05:00 PM",
          "titulo": {
            "de": "Cocktail, Pool & Panorama-Sonnenuntergang",
            "en": "Cocktail, Pool & Panoramic Sunset",
            "es": "Cóctel, Piscina y Atardecer Panorámico",
            "fr": "Cocktail, Piscine et Coucher de Soleil"
          },
          "detalle": {
            "de": "Begrüßungscocktail zum Sonnenuntergang über der Karibik. Rückkehr 19:00 Uhr.",
            "en": "Welcome cocktail at Sierra Minca watching the sunset over the Caribbean. Return 7:00 PM.",
            "es": "Cóctel de bienvenida en Sierra Minca viendo caer el sol sobre el Caribe. Regreso 7:00 PM.",
            "fr": "Cocktail de bienvenue face au coucher du soleil. Retour à 19h00."
          }
        }
      ],
      "preciosCOP": {
        "pax1": 300000,
        "pax2": 560000,
        "pax3": 750000,
        "pax4": 920000
      },
      "preciosUSD": {
        "pax1": 73,
        "pax2": 136,
        "pax3": 182,
        "pax4": 222
      },
      "tipoTarifa": "escalonada_grupo",
      "categoriaId": "trekking"
    },
    {
      "id": "trekking-escondida-pozo-azul",
      "altitud": "670 - 700 msnm",
      "incluye": {
        "de": [
          "Wasserfall-Eintritte",
          "Mittagessen (vegane Option)",
          "Snacks & Wasser",
          "Rücktransport",
          "Guide & Versicherung"
        ],
        "en": [
          "Waterfall entrance fees",
          "Lunch (vegan option)",
          "Snacks & hydration",
          "Return transport",
          "Guide & insurance"
        ],
        "es": [
          "Entradas a cascadas",
          "Almuerzo (opción vegana)",
          "Snacks e hidratación",
          "Transporte retorno",
          "Guía y seguro"
        ],
        "fr": [
          "Entrées cascades",
          "Déjeuner (option végane)",
          "Snacks et hydratation",
          "Transport retour",
          "Guide et assurance"
        ]
      },
      "resumen": {
        "de": "Klassische Route über alte Pfade, Kaffeeplantagen und zwei Wasser-Juwelen inklusive Mittagessen.",
        "en": "Classic trail through ancestral paths, coffee farms, and two freshwater gems of Minca with lunch included.",
        "es": "Ruta clásica por senderos ancestrales, cafetales y dos joyas hídricas de Minca con almuerzo incluido.",
        "fr": "Itinéraire classique par des sentiers ancestraux, caféiers et deux joyaux aquatiques avec déjeuner inclus."
      },
      "titulos": {
        "de": "Trekking Versteckter Wasserfall & Pozo Azul",
        "en": "Hidden Waterfall & Pozo Azul Trek (Amazilia Waterfall)",
        "es": "Trekking Cascada Escondida & Pozo Azul (Cascada Amazilia)",
        "fr": "Randonnée Cascade Cachée & Pozo Azul"
      },
      "duracion": {
        "de": "6 bis 7 Stunden",
        "en": "6 to 7 hours",
        "es": "6 a 7 horas",
        "fr": "6 à 7 heures"
      },
      "destacado": false,
      "dificultad": "media",
      "itinerario": [
        {
          "hora": "09:00 AM",
          "titulo": {
            "de": "Start in Minca",
            "en": "Start from Minca",
            "es": "Inicio desde Minca",
            "fr": "Départ de Minca"
          },
          "detalle": {
            "de": "Check-in und Wanderung auf alten Pfaden mit Aussichtspunkten.",
            "en": "Office check-in and hike along ancestral trails with viewpoints.",
            "es": "Registro en oficina y caminata por senderos ancestrales con miradores.",
            "fr": "Enregistrement et marche sur les sentiers ancestraux."
          }
        },
        {
          "hora": "11:00 AM",
          "titulo": {
            "de": "Baden am Versteckten Wasserfall",
            "en": "Swim at Hidden Waterfall",
            "es": "Baño en Cascada Escondida",
            "fr": "Baignade à la Cascade Cachée"
          },
          "detalle": {
            "de": "Erfrischendes Bad im kristallklaren Gebirgswasser.",
            "en": "Refreshing swim in crystal-clear mountain waters.",
            "es": "Tiempo de baño recreativo en aguas cristalinas.",
            "fr": "Baignade récréative dans des eaux cristallines."
          }
        },
        {
          "hora": "12:00 PM",
          "titulo": {
            "de": "Typisches Mittagessen",
            "en": "Traditional Lunch",
            "es": "Almuerzo Típico",
            "fr": "Déjeuner Typique"
          },
          "detalle": {
            "de": "Mittagessen unterwegs (vegane Option auf Anfrage).",
            "en": "Lunch on route (let your guide know if you prefer vegan).",
            "es": "Almuerzo en ruta (avisar al guía si requieres menú vegano).",
            "fr": "Déjeuner en route (option végane sur demande)."
          }
        },
        {
          "hora": "01:00 PM",
          "titulo": {
            "de": "Pozo Azul & Amazilia-Wasserfall",
            "en": "Pozo Azul & Amazilia Waterfall",
            "es": "Pozo Azul y Cascada Amazilia",
            "fr": "Pozo Azul et Cascade Amazilia"
          },
          "detalle": {
            "de": "Wanderung durch Kaffeeplantagen, Bad im Pozo Azul und Rückkehr um 15:00 Uhr.",
            "en": "Hike through coffee farms, swim at Pozo Azul, and return to Minca at 3:00 PM.",
            "es": "Caminata entre cafetales, baño en Pozo Azul y retorno a Minca a las 3:00 PM.",
            "fr": "Marche dans les caféiers, baignade à Pozo Azul et retour à 15h00."
          }
        }
      ],
      "preciosCOP": {
        "pax1": 180000,
        "pax2": 320000,
        "pax3": 420000,
        "pax4": 500000
      },
      "preciosUSD": {
        "pax1": 45,
        "pax2": 78,
        "pax3": 102,
        "pax4": 121
      },
      "tipoTarifa": "escalonada_grupo",
      "categoriaId": "trekking"
    },
    {
      "id": "trekking-cacao-la-candelaria",
      "altitud": "700 msnm",
      "incluye": {
        "de": [
          "Hin- & Rücktransport",
          "Kakao-Tour & Verkostung",
          "Wasserfall-Eintritt",
          "Mittagessen & Wasser",
          "Guide & Versicherung"
        ],
        "en": [
          "Round-trip transport",
          "Cacao tour & tasting",
          "Waterfall entry",
          "Lunch & hydration",
          "Guide & insurance"
        ],
        "es": [
          "Transporte ida y vuelta",
          "Tour del Cacao y degustación",
          "Entrada cascada",
          "Almuerzo e hidratación",
          "Guía y seguro"
        ],
        "fr": [
          "Transport A/R",
          "Tour du cacao et dégustation",
          "Entrée cascade",
          "Déjeuner et hydratation",
          "Guide et assurance"
        ]
      },
      "resumen": {
        "de": "Von der Kakaobohne zur handgemachten Schokolade auf der Farm La Candelaria plus Wanderung zum Wasserfall.",
        "en": "From cacao bean to artisan chocolate at La Candelaria Eco-Farm followed by a jungle trek to Amazilia Waterfall.",
        "es": "Del grano de cacao al chocolate artesanal en Finca La Candelaria seguido de senderismo y baño en Cascada Amazilia.",
        "fr": "De la fève de cacao au chocolat artisanal à La Candelaria suivi d''une randonnée vers la cascade Amazilia."
      },
      "titulos": {
        "de": "Bio-Kakao-Tour Farm La Candelaria & Amazilia-Wasserfall",
        "en": "La Candelaria Organic Cacao Tour & Amazilia Waterfall",
        "es": "Tour de Cacao Orgánico Finca La Candelaria & Cascada Amazilia",
        "fr": "Tour Cacao Bio Ferme La Candelaria & Cascade Amazilia"
      },
      "duracion": {
        "de": "7 Stunden",
        "en": "7 hours",
        "es": "7 horas",
        "fr": "7 heures"
      },
      "destacado": false,
      "dificultad": "media",
      "itinerario": [
        {
          "hora": "08:00 AM",
          "titulo": {
            "de": "Abfahrt zur Farm La Candelaria",
            "en": "Departure to La Candelaria Farm",
            "es": "Salida hacia Finca La Candelaria",
            "fr": "Départ vers la Ferme La Candelaria"
          },
          "detalle": {
            "de": "Treffen im Büro und Fahrzeugtransfer.",
            "en": "Meet at Expedition Minca office and vehicle transfer.",
            "es": "Encuentro en oficina Expedition Minca y traslado en vehículo.",
            "fr": "Rendez-vous au bureau et transfert en véhicule."
          }
        },
        {
          "hora": "09:00 AM",
          "titulo": {
            "de": "Sensorisches Kakao-Erlebnis",
            "en": "Sensory Cacao Experience",
            "es": "Experiencia Sensorial del Cacao",
            "fr": "Expérience Sensorielle du Cacao"
          },
          "detalle": {
            "de": "Rundgang durch Plantagen, Verkostung und Verarbeitung.",
            "en": "Walk through crops, taste fresh seeds, and see the bean-to-bar process.",
            "es": "Caminata por cultivos, cata de semillas y proceso completo de transformación.",
            "fr": "Visite des cultures, dégustation et transformation du cacao."
          }
        },
        {
          "hora": "10:00 AM",
          "titulo": {
            "de": "Pfad zum Amazilia-Wasserfall",
            "en": "Trail to Amazilia Waterfall",
            "es": "Sendero hacia Cascada Amazilia",
            "fr": "Sentier vers la Cascade Amazilia"
          },
          "detalle": {
            "de": "Regenwald-Trek zum Wasserfall (Ankunft 12:00 Uhr).",
            "en": "Rainforest trek to the waterfall (arrival 12:00 PM).",
            "es": "Trekking por bosque húmedo hasta la cascada (llegada 12:00 PM).",
            "fr": "Trek en forêt humide jusqu''à la cascade (arrivée 12h00)."
          }
        },
        {
          "hora": "12:00 PM",
          "titulo": {
            "de": "Mittagessen, Baden & Rückkehr",
            "en": "Lunch, Sacred Waters Swim & Return",
            "es": "Almuerzo, Baño Sagrado & Regreso",
            "fr": "Déjeuner, Baignade & Retour"
          },
          "detalle": {
            "de": "Mittagessen am Fluss, Baden und Rückkehr nach Minca um 15:30 Uhr.",
            "en": "Riverside lunch, refreshing swim, and return to Minca by 3:30 PM.",
            "es": "Almuerzo frente al río, baño recreativo y regreso a Minca a las 3:30 PM.",
            "fr": "Déjeuner au bord de l''eau, baignade et retour à Minca à 15h30."
          }
        }
      ],
      "preciosCOP": {
        "pax1": 260000,
        "pax2": 480000,
        "pax3": 660000,
        "pax4": 800000
      },
      "preciosUSD": {
        "pax1": 63,
        "pax2": 117,
        "pax3": 160,
        "pax4": 194
      },
      "tipoTarifa": "escalonada_grupo",
      "categoriaId": "trekking"
    },
    {
      "id": "trekking-night-wildlife",
      "altitud": "650 - 850 msnm",
      "incluye": {
        "de": [
          "Taschenlampen",
          "Transfer",
          "Spezialisierter Guide",
          "Snack & Wasser",
          "360°-Aussichtspunkt",
          "Vollkaskoversicherung"
        ],
        "en": [
          "Flashlights",
          "Transport",
          "Specialized guide",
          "Snack & hydration",
          "360° viewpoint",
          "All-risk insurance"
        ],
        "es": [
          "Linternas",
          "Transporte",
          "Guía especializado",
          "Snack e hidratación",
          "Mirador 360°",
          "Seguro todo riesgo"
        ],
        "fr": [
          "Lampes torches",
          "Transport",
          "Guide spécialisé",
          "Snack et hydratation",
          "Belvédère 360°",
          "Assurance tous risques"
        ]
      },
      "resumen": {
        "de": "Entdecke den Dschungel bei Nacht: Frösche, Gespenstschrecken, Eulen und die Lichter von Santa Marta.",
        "en": "Discover Minca''s jungle after dark: tree frogs, stick insects, owls, and the twinkling lights of Santa Marta from a 360° viewpoint.",
        "es": "Descubre la selva de Minca cuando cae la noche: ranas, insectos palo, búhos y las luces de Santa Marta desde el mirador.",
        "fr": "Découvrez la jungle de Minca la nuit : grenouilles, phasmes, hiboux et les lumières de Santa Marta."
      },
      "titulos": {
        "de": "Nachtwanderung Wildtiere & 360°-Aussichtspunkt",
        "en": "Night Wildlife Trek & 360° City Lights Viewpoint",
        "es": "Caminata Nocturna de Fauna Silvestre & Mirador 360°",
        "fr": "Randonnée Nocturne Faune Sauvage & Belvédère 360°"
      },
      "duracion": {
        "de": "3 bis 4 Stunden",
        "en": "3 to 4 hours",
        "es": "3 a 4 horas",
        "fr": "3 à 4 heures"
      },
      "destacado": false,
      "dificultad": "baja",
      "itinerario": [
        {
          "hora": "05:00 PM",
          "titulo": {
            "de": "Treffpunkt & Taschenlampen",
            "en": "Meetup & Flashlight Gear",
            "es": "Encuentro y Entrega de Linternas",
            "fr": "Rendez-vous et Lampes"
          },
          "detalle": {
            "de": "Start im Büro für eine 4 km lange Dämmerungswanderung.",
            "en": "Start at Expedition Minca office for a 4 km twilight hike.",
            "es": "Inicio en oficina Expedition Minca e inicio de caminata de 4 km.",
            "fr": "Départ du bureau pour une randonnée de 4 km au crépuscule."
          }
        },
        {
          "hora": "06:30 PM",
          "titulo": {
            "de": "Sonnenuntergang & Lichter von Santa Marta",
            "en": "Sunset & Santa Marta City Lights",
            "es": "Atardecer y Luces de Santa Marta",
            "fr": "Coucher de Soleil et Lumières de Santa Marta"
          },
          "detalle": {
            "de": "Pause auf dem 360°-Gipfel unter dem Sternenhimmel.",
            "en": "Pause at the 360° summit viewpoint under the stars and city lights.",
            "es": "Parada en la cima del mirador 360° para despertar los sentidos bajo la luna.",
            "fr": "Pause au sommet du belvédère 360° sous les étoiles."
          }
        },
        {
          "hora": "07:30 PM",
          "titulo": {
            "de": "Stille Suche nach Nachttieren",
            "en": "Silent Nocturnal Wildlife Search",
            "es": "Búsqueda Silenciosa de Fauna Nocturna",
            "fr": "Observation Silencieuse de la Faune Nocturne"
          },
          "detalle": {
            "de": "Abstieg mit Beobachtung von Amphibien und Insekten. Rückkehr 20:30 Uhr.",
            "en": "Descent spotting amphibians, insects, and nocturnal birds. Return 8:30 PM.",
            "es": "Descenso observando anfibios, insectos y aves nocturnas. Regreso 8:30 PM.",
            "fr": "Descente à la recherche d''amphibiens et d''insectes. Retour 20h30."
          }
        }
      ],
      "preciosCOP": {
        "pax1": 160000,
        "pax2": 300000,
        "pax3": 460000,
        "pax4": 560000
      },
      "preciosUSD": {
        "pax1": 50,
        "pax2": 90,
        "pax3": 120,
        "pax4": 160
      },
      "tipoTarifa": "escalonada_grupo",
      "categoriaId": "trekking"
    },
    {
      "id": "multidia-santa-elena-kennedy",
      "altitud": "3.100 msnm",
      "incluye": {
        "de": [
          "4x4-Transfer",
          "Vollpension & Heißgetränke",
          "Ländliche Unterkunft",
          "Kaffeetour Miramar II",
          "Guide & Versicherung"
        ],
        "en": [
          "4x4 transport",
          "All meals & hot drinks",
          "Rural lodging",
          "Miramar II coffee tour",
          "Guide & all-risk insurance"
        ],
        "es": [
          "Transporte 4x4",
          "Alimentación completa y bebidas calientes",
          "Alojamiento rural",
          "Tour de café Miramar II",
          "Guía y seguro todo riesgo"
        ],
        "fr": [
          "Transport 4x4",
          "Pension complète et boissons chaudes",
          "Hébergement rural",
          "Tour café Miramar II",
          "Guide et assurance"
        ]
      },
      "resumen": {
        "de": "Zwei Tage im Hochgebirge bis 3.100 m mit Kaffeetour, Sonnenuntergang und Sonnenaufgang vor den Schneegipfeln.",
        "en": "Two days in the high Sierra up to 3,100 m.a.s.l. featuring Miramar II coffee tour, sunset, and sunrise facing the snow-capped peaks.",
        "es": "Dos días de inmersión total en la alta montaña hasta 3.100 msnm con tour de café en Miramar II, atardecer y amanecer frente a los nevados.",
        "fr": "Deux jours en haute montagne jusqu''à 3 100 m avec tour de café, coucher et lever de soleil face aux sommets enneigés."
      },
      "titulos": {
        "de": "Trekking Farm Santa Elena & Cerro Kennedy Gipfel (2T/1N)",
        "en": "Santa Elena Farm & Cerro Kennedy Summit Trek (2D/1N)",
        "es": "Travesía Finca Santa Elena & Cumbre Cerro Kennedy (2D/1N)",
        "fr": "Trek Ferme Santa Elena & Sommet Cerro Kennedy (2J/1N)"
      },
      "duracion": {
        "de": "2 Tage / 1 Nacht",
        "en": "2 Days / 1 Night",
        "es": "2 Días / 1 Noche",
        "fr": "2 Jours / 1 Nuit"
      },
      "destacado": false,
      "dificultad": "alta",
      "itinerario": [
        {
          "hora": "Día 1 · 07:00 AM",
          "titulo": {
            "de": "4x4-Auffahrt, Kaffeetour Miramar II & La Tagua",
            "en": "4x4 Ascent, Miramar II Coffee Tour & La Tagua",
            "es": "Ascenso 4x4, Tour de Café Miramar II & La Tagua",
            "fr": "Montée 4x4, Tour Café Miramar II & La Tagua"
          },
          "detalle": {
            "de": "Kaffeeverkostung, Kulturstopp in La Tagua, Mittagessen und Sonnenuntergangswanderung.",
            "en": "High-altitude coffee tasting, La Tagua cultural stop, lunch with Doña Ana, and sunset walk.",
            "es": "Cata de café de altura, visita sector Escudo en La Tagua, almuerzo con Doña Ana y caminata de atardecer.",
            "fr": "Dégustation de café, arrêt culturel à La Tagua, déjeuner et balade au coucher du soleil."
          }
        },
        {
          "hora": "Día 2 · 05:00 AM",
          "titulo": {
            "de": "Sonnenaufgang Mirador de la Cruz & Cerro Kennedy",
            "en": "Mirador de la Cruz Sunrise & Cerro Kennedy Ascent",
            "es": "Amanecer en Mirador de la Cruz & Ascenso Cerro Kennedy",
            "fr": "Lever du Soleil Mirador de la Cruz & Cerro Kennedy"
          },
          "detalle": {
            "de": "Blick auf die Gipfel Colón & Bolívar, Aufstieg zum 360°-Gipfel, Mittagessen und Rückkehr (17:30 Uhr).",
            "en": "Views of Colón & Bolívar peaks, hike to the 360° summit (1:00 PM), lunch, and return to Minca (5:30 PM).",
            "es": "Vista a los picos Colón y Bolívar, caminata al mirador 360° (1:00 PM), almuerzo y regreso a Minca (5:30 PM).",
            "fr": "Vue sur les pics Colón et Bolívar, randonnée au sommet 360°, déjeuner et retour à Minca (17h30)."
          }
        }
      ],
      "preciosCOP": {
        "pax1": 1250000
      },
      "preciosUSD": {
        "pax1": 363
      },
      "tipoTarifa": "por_persona",
      "categoriaId": "multidia"
    },
    {
      "id": "multidia-wimake-indigena",
      "altitud": "1.800 msnm",
      "incluye": {
        "de": [
          "Transfer ab Santa Marta/Minca",
          "8 Mahlzeiten",
          "Unterkunft in Betten oder Hängematten",
          "Indigener Wiwa-Guide & Übersetzer",
          "Rituale & Versicherung"
        ],
        "en": [
          "Transport from Santa Marta/Minca",
          "8 meals",
          "Accommodation in beds or hammocks",
          "Wiwa indigenous guide & translator",
          "Spiritual rituals & insurance"
        ],
        "es": [
          "Transporte desde Santa Marta/Minca",
          "8 comidas",
          "Alojamiento en camas o hamacas",
          "Guía indígena Wiwa y traductor",
          "Rituales espirituales y seguro"
        ],
        "fr": [
          "Transport depuis Santa Marta/Minca",
          "8 repas",
          "Hébergement en lits ou hamacs",
          "Guide indigène Wiwa et traducteur",
          "Rituels et assurance"
        ]
      },
      "resumen": {
        "de": "Respektvoller Kulturaustausch mit der Wiwa-Gemeinschaft: Rituale mit Saga & Mamo und traditionelles Weben.",
        "en": "Respectful cultural exchange with the Wiwa community: spiritual ceremonies with Saga & Mamo, traditional weaving, and river rituals.",
        "es": "Convivencia respetuosa con la comunidad Wiwa: pagamentos con autoridades espirituales (Saga y Mamo), tejido tradicional y rituales del agua.",
        "fr": "Échange culturel avec la communauté Wiwa : rituels avec Saga et Mamo, tissage traditionnel et cérémonies."
      },
      "titulos": {
        "de": "Kulturelle Immersion Indigenes Reservat Wiwa Wimake (3T/2N)",
        "en": "Wiwa Wimake Indigenous Reservation Cultural Immersion (3D/2N)",
        "es": "Inmersión Cultural Resguardo Indígena Wiwa Wimake (3D/2N)",
        "fr": "Immersion Culturelle Réserve Indigène Wiwa Wimake (3J/2N)"
      },
      "duracion": {
        "de": "3 Tage / 2 Nächte",
        "en": "3 Days / 2 Nights",
        "es": "3 Días / 2 Noches",
        "fr": "3 Jours / 2 Nuits"
      },
      "destacado": true,
      "dificultad": "media",
      "itinerario": [
        {
          "hora": "Día 1 · 06:00 AM",
          "titulo": {
            "de": "Fahrt nach La Tagua, Wimake-Gemeinschaft & Versteckte Hütte",
            "en": "Route to La Tagua, Wimake Community & Hidden Cabin",
            "es": "Ruta a La Tagua, Comunidad Wimake & Cabaña Escondida",
            "fr": "Route vers La Tagua, Communauté Wimake & Cabane Cachée"
          },
          "detalle": {
            "de": "Frühstück in La Tagua, 3h Wanderung nach Wimake, Mittagessen und Aufstieg zur Hütte.",
            "en": "Breakfast in La Tagua, 3h hike to Wimake, community lunch, and walk to Hidden Cabin.",
            "es": "Desayuno en La Tagua, caminata de 3h a Wimake, almuerzo comunitario y ascenso a Cabaña Escondida.",
            "fr": "Petit-déjeuner à La Tagua, marche de 3h vers Wimake, déjeuner et montée à la cabane."
          }
        },
        {
          "hora": "Día 2 · 08:00 AM",
          "titulo": {
            "de": "Flussritual, Poporo-Lehre & Feuerzeremonie",
            "en": "River Ritual, Poporo Teaching & Fire Ceremony",
            "es": "Ritual del Río, Enseñanza del Poporo & Pagamento de Fuego",
            "fr": "Rituel de la Rivière, Enseignement du Poporo & Cérémonie du Feu"
          },
          "detalle": {
            "de": "Ritualbad im Fluss, Opfergabe mit Wiwa Saga, Jayo-Blättertee und Feuerzeremonie.",
            "en": "Ritual river bath, spiritual offering led by Wiwa Saga, jayo leaf tea, and evening fire ceremony.",
            "es": "Baño ritual en el río, pagamento guiado por Saga Wiwa, té de hoja de jayo y ceremonia nocturna.",
            "fr": "Bain rituel, offrande guidée par la Saga Wiwa, thé de feuille de jayo et cérémonie du feu."
          }
        },
        {
          "hora": "Día 3 · 06:45 AM",
          "titulo": {
            "de": "Palmweben, Gespräch mit dem Mamo & Rückkehr",
            "en": "Palm Weaving, Talk with the Mamo & Return",
            "es": "Tejido de Palma, Diálogo con el Mamo & Retorno",
            "fr": "Tissage de Palme, Dialogue avec le Mamo & Retour"
          },
          "detalle": {
            "de": "Traditionelles Weben, Gespräch mit dem Mamo, Mittagessen in La Tagua und Rückkehr (16:00 Uhr).",
            "en": "Traditional palm weaving, ancestral wisdom talk with the Mamo, lunch in La Tagua, and return (4:00 PM).",
            "es": "Taller de tejido tradicional, charla ancestral con el Mamo, almuerzo en La Tagua y regreso (4:00 PM).",
            "fr": "Atelier de tissage, échange avec le Mamo, déjeuner à La Tagua et retour (16h00)."
          }
        }
      ],
      "preciosCOP": {
        "pax1": 1750000
      },
      "preciosUSD": {
        "pax1": 423
      },
      "tipoTarifa": "por_persona",
      "categoriaId": "multidia"
    },
    {
      "id": "multidia-ciudad-perdida",
      "altitud": "1.200 msnm",
      "incluye": {
        "de": [
          "Jeep-Transfer hin & zurück",
          "Vollverpflegung & Snacks",
          "Camp-Unterkünfte",
          "Eintritt Teyuna-Park",
          "Indigene Guides & Übersetzer",
          "Gemeindebeitrag & Versicherung"
        ],
        "en": [
          "Round-trip Jeep transport",
          "Full board & snacks",
          "Camp accommodations",
          "Teyuna Park entrance",
          "Native guides & English translator",
          "Community contribution & insurance"
        ],
        "es": [
          "Transporte Jeep ida y vuelta",
          "Alimentación completa y snacks",
          "Alojamiento en campamentos",
          "Entradas Parque Teyuna",
          "Guías nativos y traductor inglés",
          "Aporte a comunidades y seguro"
        ],
        "fr": [
          "Transport Jeep A/R",
          "Pension complète et snacks",
          "Hébergement en camps",
          "Entrée Parc Teyuna",
          "Guides natifs et traducteur anglais",
          "Contribution communautaire et assurance"
        ]
      },
      "resumen": {
        "de": "Südamerikas legendärer Dschungel-Trek zur heiligen Tayrona-Stadt aus dem 8. Jahrhundert mit Wiwa- & Kogui-Guides.",
        "en": "South America''s iconic jungle trek to the 8th-century Tayrona sacred city led by native Wiwa and Kogui guides.",
        "es": "La gran travesía arqueológica de Sudamérica hacia la ciudad sagrada Tayrona del siglo VIII con guías nativos Wiwa y Kogui.",
        "fr": "Le grand trek archéologique vers la cité sacrée Tayrona du VIIIe siècle avec guides natifs Wiwa et Kogui."
      },
      "titulos": {
        "de": "Verlorene Stadt / Teyuna Expedition (4 Tage / 3 Nächte)",
        "en": "Lost City / Teyuna Archaeological Expedition (4 Days / 3 Nights)",
        "es": "Expedición Ciudad Perdida / Teyuna (4 Días / 3 Noches)",
        "fr": "Expédition Cité Perdue / Teyuna (4 Jours / 3 Nuits)"
      },
      "duracion": {
        "de": "4 Tage / 3 Nächte",
        "en": "4 Days / 3 Nights",
        "es": "4 Días / 3 Noches",
        "fr": "4 Jours / 3 Nuits"
      },
      "destacado": true,
      "dificultad": "alta",
      "itinerario": [
        {
          "hora": "Día 1 · 08:30 AM",
          "titulo": {
            "de": "Jeep nach El Mamey & Wanderung zu Camp 1",
            "en": "Jeep to El Mamey & Hike to Camp 1",
            "es": "Jeep a El Mamey & Caminata al Campamento 1",
            "fr": "Jeep vers El Mamey & Marche vers le Camp 1"
          },
          "detalle": {
            "de": "2h 4x4-Transfer, Mittagessen in El Mamey und Dschungelwanderung bis 17:00 Uhr.",
            "en": "2h 4x4 transfer, lunch in El Mamey, and jungle hike arriving at Camp 1 by 5:00 PM.",
            "es": "Traslado de 2h en 4x4, almuerzo en El Mamey y senderismo ecológico hasta las 5:00 PM.",
            "fr": "Transfert 4x4 de 2h, déjeuner à El Mamey et randonnée jusqu''à 17h00."
          }
        },
        {
          "hora": "Día 2 · 06:00 AM",
          "titulo": {
            "de": "Wiwa-Wasserfall & Camp Paraíso Teyuna",
            "en": "Wiwa Waterfall & Paraíso Teyuna Camp",
            "es": "Cascada Wiwa & Campamento Paraíso Teyuna",
            "fr": "Cascade Wiwa & Camp Paraíso Teyuna"
          },
          "detalle": {
            "de": "8-stündige Wanderung entlang des Buritaca-Flusses mit Bad am Wiwa-Wasserfall.",
            "en": "8-hour total trek along the Buritaca River with a refreshing swim at Wiwa Waterfall.",
            "es": "Travesía de 8 horas en total bordeando el río Buritaca con baño en cascada Wiwa.",
            "fr": "Trek de 8h longeant la rivière Buritaca avec baignade à la cascade Wiwa."
          }
        },
        {
          "hora": "Día 3 · 05:30 AM",
          "titulo": {
            "de": "1.250 Steinstufen & Terrassen der Verlorenen Stadt",
            "en": "1,250 Stone Steps & Lost City Terraces",
            "es": "Ascenso de 1.250 Escalones & Terrazas de Ciudad Perdida",
            "fr": "1 250 Marches & Terrasses de la Cité Perdue"
          },
          "detalle": {
            "de": "3h Führung durch die 4 archäologischen Sektoren von Teyuna und Rückkehr zum Wiwa-Camp.",
            "en": "3h guided exploration of Teyuna''s 4 archaeological sectors and afternoon return to Wiwa Camp.",
            "es": "Recorrido guiado de 3h por los 4 sectores arqueológicos de Teyuna y descenso al Campamento Wiwa.",
            "fr": "Visite guidée de 3h des 4 secteurs archéologiques de Teyuna et retour au camp Wiwa."
          }
        },
        {
          "hora": "Día 4 · 06:00 AM",
          "titulo": {
            "de": "Rückwanderung nach El Mamey & Rücktransfer",
            "en": "Return Hike to El Mamey & Transfer Back",
            "es": "Retorno a El Mamey & Traslado Final",
            "fr": "Retour à El Mamey & Transfert Final"
          },
          "detalle": {
            "de": "Rückmarsch mit Stopp im indigenen Kunsthandwerksladen, Mittagessen 12:00 Uhr, Ankunft 16:00 Uhr.",
            "en": "Return trek stopping at an indigenous craft shop, lunch at 12:00 PM, arrival at 4:00 PM.",
            "es": "Caminata de regreso con parada en tienda artesanal indígena, almuerzo 12:00 PM y llegada 4:00 PM.",
            "fr": "Marche retour avec arrêt boutique artisanale indigène, déjeuner à 12h00 et arrivée à 16h00."
          }
        }
      ],
      "preciosCOP": {
        "pax1": 2300000
      },
      "preciosUSD": {
        "pax1": 555
      },
      "tipoTarifa": "por_persona",
      "categoriaId": "multidia"
    },
    {
      "id": "aventura-canyoning-gaira",
      "altitud": "700 msnm",
      "incluye": {
        "de": [
          "Komplette Sicherheitsausrüstung",
          "Zertifizierte Guides",
          "Mittagessen & Erfrischung",
          "Zustiegswanderung",
          "Vollkaskoversicherung"
        ],
        "en": [
          "Full safety equipment",
          "Certified guides",
          "Lunch & refreshments",
          "Approach trek",
          "All-risk insurance"
        ],
        "es": [
          "Equipo completo de seguridad",
          "Guías certificados",
          "Almuerzo y refrigerio",
          "Trekking de aproximación",
          "Seguro todo riesgo"
        ],
        "fr": [
          "Équipement de sécurité complet",
          "Guides certifiés",
          "Déjeuner et rafraîchissements",
          "Marche d''approche",
          "Assurance tous risques"
        ]
      },
      "resumen": {
        "de": "Pures Adrenalin beim Abseilen an den Wasserfällen des Gaira-Flusses mit zertifizierter Ausrüstung.",
        "en": "Pure adrenaline rappelling down rock faces and waterfalls of the Gaira River with certified safety gear.",
        "es": "Adrenalina pura descendiendo por paredes de roca y caídas de agua del Río Gaira con equipo certificado y guías expertos.",
        "fr": "Adrénaline pure en rappel le long des cascades de la rivière Gaira avec équipement certifié."
      },
      "titulos": {
        "de": "Gaira-Fluss Wasserfall-Canyoning",
        "en": "Gaira River Waterfall Canyoning Adventure",
        "es": "Canyoning & Descenso en Cascada Río Gaira",
        "fr": "Canyoning & Descente Cascade Rivière Gaira"
      },
      "duracion": {
        "de": "4 Stunden",
        "en": "4 hours",
        "es": "4 horas",
        "fr": "4 heures"
      },
      "destacado": false,
      "dificultad": "media",
      "itinerario": [
        {
          "hora": "Paso 1",
          "titulo": {
            "de": "Sicherheitsbriefing & Ausrüstung",
            "en": "Safety Briefing & Gear Fitting",
            "es": "Briefing de Seguridad & Equipamiento",
            "fr": "Briefing Sécurité & Équipement"
          },
          "detalle": {
            "de": "Anpassen von Gurten, Helmen und Basis-Abseilübung.",
            "en": "Fitting harnesses, helmets, and basic rappelling practice.",
            "es": "Ajuste de arneses, cascos y práctica básica de descenso.",
            "fr": "Ajustement des harnais, casques et pratique de base."
          }
        },
        {
          "hora": "Paso 2",
          "titulo": {
            "de": "Abseilen an den Gaira-Wasserfällen",
            "en": "Gaira River Waterfall Rappelling",
            "es": "Descenso en Cascadas del Río Gaira",
            "fr": "Descente des Cascades du Río Gaira"
          },
          "detalle": {
            "de": "Geführter Abstieg durch Schluchten und klare Becken des Gaira-Flusses.",
            "en": "Guided descent through canyons and crystal pools of the Gaira River.",
            "es": "Recorrido guiado por cañones y pozos cristalinos del Río Gaira.",
            "fr": "Descente guidée à travers les canyons et bassins cristallins."
          }
        },
        {
          "hora": "Paso 3",
          "titulo": {
            "de": "Mittagessen & Rückkehr",
            "en": "Countryside Lunch & Return",
            "es": "Almuerzo Campestre & Retorno",
            "fr": "Déjeuner Champêtre & Retour"
          },
          "detalle": {
            "de": "Stärkendes Mittagessen und Rückkehr zum Treffpunkt in Minca.",
            "en": "Hearty lunch and return to the meeting point in Minca.",
            "es": "Almuerzo recuperador y regreso al punto de encuentro en Minca.",
            "fr": "Déjeuner revigorant et retour au point de rendez-vous."
          }
        }
      ],
      "preciosCOP": {
        "pax1": 280000
      },
      "preciosUSD": {
        "pax1": 68
      },
      "tipoTarifa": "por_persona",
      "categoriaId": "aventura_4x4"
    },
    {
      "id": "aventura-cabalgata-cacao",
      "altitud": "650 - 850 msnm",
      "incluye": {
        "de": [
          "Geführter Ausritt & Ausrüstung",
          "Kaffee- & Kakaotour San Rafael",
          "Frühstück oder Mittagessen",
          "Erfrischungen & Versicherung"
        ],
        "en": [
          "Guided horseback ride & gear",
          "Coffee & cacao tour at San Rafael Farm",
          "Breakfast or lunch",
          "Refreshments & insurance"
        ],
        "es": [
          "Cabalgata guiada y equipo",
          "Tour de café y cacao en Finca San Rafael",
          "Desayuno o almuerzo",
          "Refrigerios y seguro todo riesgo"
        ],
        "fr": [
          "Balade à cheval et équipement",
          "Tour café et cacao à San Rafael",
          "Petit-déjeuner ou déjeuner",
          "Rafraîchissements et assurance"
        ]
      },
      "resumen": {
        "de": "Malerischer Ausritt auf Waldwegen zur Farm San Rafael mit Kaffee-/Kakaotour und Frühstück oder Mittagessen.",
        "en": "Scenic horseback ride along forest trails to San Rafael Farm with artisan coffee & cacao tour plus breakfast or lunch.",
        "es": "Recorrido ecuestre por senderos ecológicos hasta Finca San Rafael con tour artesanal de café, cacao y desayuno o almuerzo.",
        "fr": "Balade à cheval sur des sentiers écologiques vers la ferme San Rafael avec tour café/cacao et repas."
      },
      "titulos": {
        "de": "Ökologischer Ausritt & Kakao-/Kaffeetour (Farm San Rafael)",
        "en": "Ecological Horseback Riding & Cacao/Coffee Tour (San Rafael Farm)",
        "es": "Cabalgata Ecológica & Tour de Café y Cacao (Finca San Rafael)",
        "fr": "Randonnée Équestre Écologique & Tour Cacao/Café (Ferme San Rafael)"
      },
      "duracion": {
        "de": "3 Stunden",
        "en": "3 hours",
        "es": "3 horas",
        "fr": "3 heures"
      },
      "destacado": false,
      "dificultad": "baja",
      "itinerario": [
        {
          "hora": "Paso 1",
          "titulo": {
            "de": "Pferdezuteilung & Waldpfad",
            "en": "Horse Pairing & Forest Trail",
            "es": "Asignación de Caballos & Sendero Ecológico",
            "fr": "Attribution des Chevaux & Sentier"
          },
          "detalle": {
            "de": "Kurze Einweisung und entspannter Ritt durch den Tropenwald.",
            "en": "Basic briefing and relaxed ride through tropical forest and viewpoints.",
            "es": "Inducción básica y cabalgata tranquila entre vegetación tropical y miradores.",
            "fr": "Briefing de base et balade tranquille à travers la forêt tropicale."
          }
        },
        {
          "hora": "Paso 2",
          "titulo": {
            "de": "Kaffee- & Kakaotour auf Farm San Rafael",
            "en": "Coffee & Cacao Tour at San Rafael Farm",
            "es": "Tour de Café & Cacao en Finca San Rafael",
            "fr": "Tour Café & Cacao à la Ferme San Rafael"
          },
          "detalle": {
            "de": "Handwerkliche Verkostung und Rundgang durch traditionelle Kulturen.",
            "en": "Artisan tasting and guided walk through traditional crops.",
            "es": "Degustación artesanal y recorrido por cultivos tradicionales.",
            "fr": "Dégustation artisanale et visite des cultures traditionnelles."
          }
        },
        {
          "hora": "Paso 3",
          "titulo": {
            "de": "Frühstück oder Mittagessen & Rückkehr",
            "en": "Breakfast or Lunch & Return",
            "es": "Desayuno o Almuerzo & Retorno",
            "fr": "Petit-déjeuner ou Déjeuner & Retour"
          },
          "detalle": {
            "de": "Typische Mahlzeit inklusive und Rückkehr zum Ausgangspunkt.",
            "en": "Traditional meal included and return to starting point.",
            "es": "Comida típica incluida y regreso al punto de partida.",
            "fr": "Repas typique inclus et retour au point de départ."
          }
        }
      ],
      "preciosCOP": {
        "pax1": 260000
      },
      "preciosUSD": {
        "pax1": 63
      },
      "tipoTarifa": "por_persona",
      "categoriaId": "aventura_4x4"
    },
    {
      "id": "aventura-circuito-6-lugares",
      "altitud": "650 - 1.350 msnm",
      "incluye": {
        "de": [
          "4x4-Transfer gesamte Strecke",
          "Wasserfall- & Farmeintritte",
          "Kaffeetour",
          "Mittagessen in Sierra Minca",
          "Guide, Snacks & Versicherung"
        ],
        "en": [
          "Full-circuit 4x4 transport",
          "Waterfall & farm entries",
          "Coffee tour",
          "Lunch at Sierra Minca",
          "Guide, snacks & insurance"
        ],
        "es": [
          "Transporte 4x4 todo el circuito",
          "Entradas a cascadas y finca",
          "Tour de café",
          "Almuerzo en Sierra Minca",
          "Guía, refrigerios y seguro"
        ],
        "fr": [
          "Transport 4x4 tout le circuit",
          "Entrées cascades et ferme",
          "Tour du café",
          "Déjeuner à Sierra Minca",
          "Guide, snacks et assurance"
        ]
      },
      "resumen": {
        "de": "Entdecke Mincas 6 Highlights an einem Tag: Pozo Azul, La Victoria, Los Pinos, Sierra Minca, Marinka und Ohr der Welt. Basispreis; variiert je nach Fahrzeugtyp (4x4, Motorrad oder Quad).",
        "en": "Discover Minca''s 6 icons effortlessly in one day: Pozo Azul, Hacienda La Victoria, Los Pinos, Sierra Minca, Marinka, and Ear of the World. Base rate; varies by vehicle type (4x4, moto, or ATV).",
        "es": "Conoce los 6 íconos de Minca en un solo día sin esfuerzo: Pozo Azul, Hacienda La Victoria, Los Pinos, Sierra Minca, Marinka y Oído del Mundo. Tarifa base según tipo de vehículo (4x4, moto o cuatrimoto).",
        "fr": "Découvrez les 6 icônes de Minca en une journée : Pozo Azul, La Victoria, Los Pinos, Sierra Minca, Marinka et Oreille du Monde. Tarif de base selon le véhicule (4x4, moto ou quad)."
      },
      "titulos": {
        "de": "Ganztägige 4x4-Rundfahrt: 6 Highlights von Minca",
        "en": "Full-Day 4x4 Circuit: 6 Must-See Places in Minca",
        "es": "Circuito Full Day 4x4: 6 Lugares Imperdibles de Minca",
        "fr": "Circuit Journée Complète 4x4 : 6 Lieux Incontournables"
      },
      "duracion": {
        "de": "7 bis 9 Stunden",
        "en": "7 to 9 hours",
        "es": "7 a 9 horas",
        "fr": "7 à 9 heures"
      },
      "destacado": true,
      "dificultad": "baja",
      "itinerario": [
        {
          "hora": "Parada 1 & 2",
          "titulo": {
            "de": "Pozo Azul & Hacienda La Victoria (1892)",
            "en": "Pozo Azul & Hacienda La Victoria (1892)",
            "es": "Pozo Azul & Hacienda La Victoria (1892)",
            "fr": "Pozo Azul & Hacienda La Victoria (1892)"
          },
          "detalle": {
            "de": "Bad im kühlen Pozo Azul und historische Kaffeetour auf La Victoria.",
            "en": "Swim in Pozo Azul''s cool pools and historic coffee tour at La Victoria.",
            "es": "Baño en las aguas frías de Pozo Azul y tour cafetero histórico en La Victoria.",
            "fr": "Baignade à Pozo Azul et visite historique du café à La Victoria."
          }
        },
        {
          "hora": "Parada 3 & 4",
          "titulo": {
            "de": "Aussichtspunkt Los Pinos & Mittagessen Sierra Minca",
            "en": "Los Pinos 360° Viewpoint & Sierra Minca Lunch",
            "es": "Mirador Los Pinos (360°) & Almuerzo en Sierra Minca",
            "fr": "Belvédère Los Pinos & Déjeuner à Sierra Minca"
          },
          "detalle": {
            "de": "Panoramablick auf Santa Marta von Los Pinos und Mittagessen in Sierra Minca.",
            "en": "Panoramic views of Santa Marta from Los Pinos followed by lunch at Sierra Minca.",
            "es": "Panorámica de Santa Marta y las montañas desde Los Pinos y almuerzo en Sierra Minca.",
            "fr": "Vue panoramique sur Santa Marta depuis Los Pinos et déjeuner à Sierra Minca."
          }
        },
        {
          "hora": "Parada 5 & 6",
          "titulo": {
            "de": "Marinka-Wasserfall & Ohr der Welt",
            "en": "Marinka Waterfall & Ear of the World",
            "es": "Cascada Marinka & Oído del Mundo",
            "fr": "Cascade Marinka & Oreille du Monde"
          },
          "detalle": {
            "de": "Bad in den Marinka-Wasserfällen und Naturverbindung am Ohr der Welt.",
            "en": "Swim in Marinka''s twin falls and peaceful connection at Ear of the World.",
            "es": "Baño en las dos caídas de Marinka y conexión espiritual en Oído del Mundo.",
            "fr": "Baignade aux cascades Marinka et connexion à l''Oreille du Monde."
          }
        }
      ],
      "preciosCOP": {
        "pax1": 700000,
        "pax2": 1000000,
        "pax3": 1200000,
        "pax4": 1400000
      },
      "preciosUSD": {
        "pax1": 170,
        "pax2": 242,
        "pax3": 290,
        "pax4": 340
      },
      "tipoTarifa": "escalonada_grupo",
      "categoriaId": "aventura_4x4"
    },
    {
      "id": "aventura-mountain-bike",
      "altitud": "1.350 - 600 msnm",
      "incluye": {
        "de": [
          "Mountainbike & Helm",
          "4x4-Bergtransport",
          "Mittagessen & Snacks",
          "Wasser & Guide",
          "Vollkaskoversicherung"
        ],
        "en": [
          "Mountain bike & helmet",
          "4x4 uphill transport",
          "Lunch & snacks",
          "Hydration & guide",
          "All-risk insurance"
        ],
        "es": [
          "Bicicleta de montaña y casco",
          "Transporte 4x4 ascenso",
          "Almuerzo y snacks",
          "Hidratación y guía",
          "Seguro todo riesgo"
        ],
        "fr": [
          "VTT et casque",
          "Transport 4x4 montée",
          "Déjeuner et snacks",
          "Hydratation et guide",
          "Assurance tous risques"
        ]
      },
      "resumen": {
        "de": "4x4-Shuttle hinauf nach Los Pinos (+1.000 m) und rasante Mountainbike-Abfahrt zurück nach Minca.",
        "en": "4x4 shuttle up to Los Pinos (+1,000 m) overlooking Rodadero followed by an exhilarating mountain bike descent back to Minca.",
        "es": "Subida en 4x4 hasta Los Pinos (+1.000 msnm) con vista al Rodadero y descenso en bicicleta de montaña entre bosques y miradores.",
        "fr": "Montée en 4x4 jusqu''à Los Pinos (+1 000 m) et descente en VTT à travers forêts et belvédères."
      },
      "titulos": {
        "de": "Minca Mountainbike-Tour (Abfahrt ab Los Pinos)",
        "en": "Minca Mountain Bike Tour (Downhill from Los Pinos)",
        "es": "Minca Mountain Bike Tour (Descenso desde Los Pinos)",
        "fr": "Minca VTT Tour (Descente depuis Los Pinos)"
      },
      "duracion": {
        "de": "6 bis 7 Stunden",
        "en": "6 to 7 hours",
        "es": "6 a 7 horas",
        "fr": "6 à 7 heures"
      },
      "destacado": false,
      "dificultad": "media",
      "itinerario": [
        {
          "hora": "07:00 AM",
          "titulo": {
            "de": "4x4-Shuttle nach Los Pinos",
            "en": "4x4 Shuttle to Los Pinos",
            "es": "Salida en 4x4 hacia Los Pinos",
            "fr": "Navette 4x4 vers Los Pinos"
          },
          "detalle": {
            "de": "Check-in im Büro und Auffahrt im 4x4-Fahrzeug.",
            "en": "Check-in at Expedition Minca office and uphill 4x4 ride.",
            "es": "Registro en oficina Expedition Minca y ascenso en vehículo.",
            "fr": "Enregistrement au bureau et montée en véhicule 4x4."
          }
        },
        {
          "hora": "08:00 AM",
          "titulo": {
            "de": "Aussichtspunkt Los Pinos & Bike-Check",
            "en": "Los Pinos Viewpoint & Bike Prep",
            "es": "Mirador Los Pinos & Preparación de Bicis",
            "fr": "Belvédère Los Pinos & Préparation VTT"
          },
          "detalle": {
            "de": "Panoramablick auf Santa Marta & Rodadero, Aufwärmen und Bike-Anpassung.",
            "en": "Panoramic views of Santa Marta & Rodadero, warm-up, and bike fitting.",
            "es": "Vista panorámica de Santa Marta y El Rodadero, calentamiento y ajuste de bicicletas.",
            "fr": "Vue panoramique sur Santa Marta et Rodadero, échauffement et réglage des vélos."
          }
        },
        {
          "hora": "09:30 AM",
          "titulo": {
            "de": "Mountainbike-Abfahrt mit Erfrischungsstopps",
            "en": "Mountain Bike Descent with Refreshing Stops",
            "es": "Descenso en Mountain Bike con Paradas Refrescantes",
            "fr": "Descente VTT avec Pauses Rafraîchissantes"
          },
          "detalle": {
            "de": "Geführte Abfahrt über Bergpfade zurück ins Dorf.",
            "en": "Guided downhill ride along mountain trails back to town.",
            "es": "Rodada guiada por caminos de montaña hasta llegar al pueblo.",
            "fr": "Descente guidée sur les pistes de montagne jusqu''au village."
          }
        },
        {
          "hora": "02:00 PM",
          "titulo": {
            "de": "Mittagessen in Minca & Abschluss",
            "en": "Lunch in Minca & Wrap-up",
            "es": "Almuerzo en Minca & Cierre",
            "fr": "Déjeuner à Minca & Clôture"
          },
          "detalle": {
            "de": "Inkludiertes Mittagessen und Ankunft im Büro Expedition Minca.",
            "en": "Included lunch and arrival at Expedition Minca office.",
            "es": "Almuerzo incluido y llegada a la oficina de Expedition Minca.",
            "fr": "Déjeuner inclus et arrivée au bureau Expedition Minca."
          }
        }
      ],
      "preciosCOP": {
        "pax1": 350000,
        "pax2": 600000,
        "pax3": 750000,
        "pax4": 1000000
      },
      "preciosUSD": {
        "pax1": 85,
        "pax2": 170,
        "pax3": 182,
        "pax4": 242
      },
      "tipoTarifa": "escalonada_grupo",
      "categoriaId": "aventura_4x4"
    },
    {
      "id": "aventura-cafe-victoria-1892",
      "altitud": "1.100 msnm",
      "incluye": {
        "de": [
          "4x4-Transfer hin & zurück",
          "Eintritt & Führung La Victoria",
          "Unbegrenzt Kaffee vor Ort",
          "Vollkaskoversicherung"
        ],
        "en": [
          "Round-trip 4x4 transport",
          "La Victoria entry & guided tour",
          "Unlimited coffee during visit",
          "All-risk insurance"
        ],
        "es": [
          "Transporte 4x4 ida y vuelta",
          "Entrada y tour guiado en La Victoria",
          "Café ilimitado durante la visita",
          "Seguro todo riesgo"
        ],
        "fr": [
          "Transport 4x4 A/R",
          "Entrée et visite guidée La Victoria",
          "Café illimité pendant la visite",
          "Assurance tous risques"
        ]
      },
      "resumen": {
        "de": "Besuche Mincas älteste Kaffeeplantage (gegr. 1892) mit originaler Pelton-Wasserkrafttechnik und unbegrenztem Kaffee. Basispreis; variiert je nach Fahrzeugtyp (4x4, Motorrad oder Quad).",
        "en": "Visit Minca''s oldest coffee estate (est. 1892) featuring original Pelton waterwheel machinery and unlimited fresh coffee. Base rate; varies by vehicle type (4x4, moto, or ATV).",
        "es": "Visita la finca cafetera más antigua de Minca (fundada en 1892) con maquinaria hidráulica Pelton original y café ilimitado. Tarifa base según tipo de vehículo (4x4, moto o cuatrimoto).",
        "fr": "Visitez la plus ancienne plantation de café de Minca (1892) avec ses machines hydrauliques d''origine. Tarif de base selon le véhicule (4x4, moto ou quad)."
      },
      "titulos": {
        "de": "Historische Kaffeetour Hacienda La Victoria (1892)",
        "en": "Historic Coffee Tour at Hacienda La Victoria (1892)",
        "es": "Tour de Café Histórico Hacienda La Victoria (1892)",
        "fr": "Tour Historique du Café Hacienda La Victoria (1892)"
      },
      "duracion": {
        "de": "3 Stunden",
        "en": "3 hours",
        "es": "3 horas",
        "fr": "3 heures"
      },
      "destacado": false,
      "dificultad": "baja",
      "itinerario": [
        {
          "hora": "10:00 AM",
          "titulo": {
            "de": "4x4-Abfahrt ab Minca",
            "en": "4x4 Departure from Minca",
            "es": "Salida en 4x4 desde Minca",
            "fr": "Départ 4x4 de Minca"
          },
          "detalle": {
            "de": "Malerische 6,7 km Fahrt vorbei an Bächen und üppiger Flora.",
            "en": "Scenic 6.7 km drive passing crystal streams and lush flora.",
            "es": "Recorrido panorámico de 6.7 km rodeado de quebradas y flora.",
            "fr": "Trajet panoramique de 6,7 km longeant ruisseaux et forêt."
          }
        },
        {
          "hora": "11:00 AM",
          "titulo": {
            "de": "Begrüßungskaffee & Lebendes Museum von 1892",
            "en": "Welcome Coffee & 1892 Living Museum",
            "es": "Café de Bienvenida & Museo Vivo de 1892",
            "fr": "Café de Bienvenue & Musée Vivant de 1892"
          },
          "detalle": {
            "de": "Komplette Führung durch Nassmühle, nachhaltige Pelton-Turbine und Rösterei.",
            "en": "Full tour of the wet mill, sustainable Pelton turbine, and roasting process.",
            "es": "Recorrido completo por el beneficio húmedo, turbina Pelton sostenible y proceso de tueste.",
            "fr": "Visite complète du moulin humide, de la turbine Pelton et de la torréfaction."
          }
        },
        {
          "hora": "01:30 PM",
          "titulo": {
            "de": "Rückkehr nach Minca",
            "en": "Return to Minca",
            "es": "Retorno a Minca",
            "fr": "Retour à Minca"
          },
          "detalle": {
            "de": "Ankunft im Büro Expedition Minca um 14:00 Uhr.",
            "en": "Arrival back at Expedition Minca office at 2:00 PM.",
            "es": "Llegada a la oficina Expedition Minca a las 2:00 PM.",
            "fr": "Arrivée au bureau Expedition Minca à 14h00."
          }
        }
      ],
      "preciosCOP": {
        "pax1": 350000,
        "pax2": 440000,
        "pax3": 550000,
        "pax4": 600000
      },
      "preciosUSD": {
        "pax1": 85,
        "pax2": 107,
        "pax3": 133,
        "pax4": 146
      },
      "tipoTarifa": "escalonada_grupo",
      "categoriaId": "aventura_4x4"
    },
    {
      "id": "aventura-cacao-san-rafael-4x4",
      "altitud": "750 msnm",
      "incluye": {
        "de": [
          "4x4-Transfer",
          "Eintritt Farm San Rafael",
          "Kaffee- & Kakaotour",
          "Schokoladenmaske & Verkostung",
          "Guide & Versicherung"
        ],
        "en": [
          "4x4 transport",
          "San Rafael Farm entry",
          "Coffee & cacao tour",
          "Chocolate facial mask & artisan tasting",
          "Guide & insurance"
        ],
        "es": [
          "Transporte 4x4",
          "Entrada Finca San Rafael",
          "Tour café y cacao",
          "Mascarilla de chocolate y cata artesanal",
          "Guía y seguro todo riesgo"
        ],
        "fr": [
          "Transport 4x4",
          "Entrée Ferme San Rafael",
          "Tour café et cacao",
          "Masque chocolat et dégustation",
          "Guide et assurance"
        ]
      },
      "resumen": {
        "de": "4x4-Fahrt zur Farm San Rafael mit alten Wiwa-Steinstufen, Verkostungen und organischer Schokoladen-Gesichtsmaske.",
        "en": "4x4 ride to San Rafael Farm featuring ancestral Wiwa stone steps, artisan tastings, and an organic chocolate facial mask.",
        "es": "Ruta 4x4 hasta Finca San Rafael con sendero ancestral Wiwa, degustación de productos artesanales y mascarilla facial de cacao.",
        "fr": "Trajet 4x4 vers la ferme San Rafael avec sentier ancestral Wiwa, dégustations et masque facial au chocolat."
      },
      "titulos": {
        "de": "Kakao-, Kaffee- & Schokoladenmasken-Tour (Farm San Rafael 4x4)",
        "en": "Cacao, Coffee & Chocolate Mask Tour (San Rafael Farm 4x4)",
        "es": "Tour de Cacao, Café & Mascarilla de Chocolate (Finca San Rafael 4x4)",
        "fr": "Tour Cacao, Café & Masque au Chocolat (Ferme San Rafael 4x4)"
      },
      "duracion": {
        "de": "3 Stunden",
        "en": "3 hours",
        "es": "3 horas",
        "fr": "3 heures"
      },
      "destacado": false,
      "dificultad": "baja",
      "itinerario": [
        {
          "hora": "10:00 AM",
          "titulo": {
            "de": "4x4-Abfahrt zur Farm San Rafael",
            "en": "4x4 Departure to San Rafael Farm",
            "es": "Salida en 4x4 rumbo a Finca San Rafael",
            "fr": "Départ 4x4 vers la Ferme San Rafael"
          },
          "detalle": {
            "de": "2 km 4x4-Strecke mit Aussichtspunkten und klaren Bächen.",
            "en": "2 km 4x4 trail with viewpoints and crystal-clear streams.",
            "es": "Travesía de 2 km en 4x4 con miradores y fuentes de agua cristalina.",
            "fr": "Piste 4x4 de 2 km avec belvédères et sources cristallines."
          }
        },
        {
          "hora": "11:00 AM",
          "titulo": {
            "de": "Begrüßungsgetränk, Wiwa-Stufen & Verkostung",
            "en": "Welcome Drink, Wiwa Steps & Artisan Tasting",
            "es": "Bebida de Bienvenida, Sendero Wiwa & Cata Artesanal",
            "fr": "Boisson de Bienvenue, Sentier Wiwa & Dégustation"
          },
          "detalle": {
            "de": "Rundgang durch Plantagen, Vom-Samen-zur-Tasse-Prozess und Schokoladenmaske.",
            "en": "Walk through coffee & cacao crops, seed-to-cup process, and organic chocolate mask.",
            "es": "Recorrido por cultivos de café y cacao, explicación del proceso de semilla a taza y mascarilla de cacao.",
            "fr": "Visite des cultures, processus de la graine à la tasse et masque au cacao."
          }
        },
        {
          "hora": "01:00 PM",
          "titulo": {
            "de": "Rückkehr nach Minca",
            "en": "Return to Minca",
            "es": "Regreso a Minca",
            "fr": "Retour à Minca"
          },
          "detalle": {
            "de": "Rückkehr zum Büro Expedition Minca im Ort.",
            "en": "Return to Expedition Minca office in town.",
            "es": "Retorno a la oficina Expedition Minca en el centro del pueblo.",
            "fr": "Retour au bureau Expedition Minca au village."
          }
        }
      ],
      "preciosCOP": {
        "pax1": 200000,
        "pax2": 300000,
        "pax3": 400000,
        "pax4": 450000
      },
      "preciosUSD": {
        "pax1": 60,
        "pax2": 73,
        "pax3": 97,
        "pax4": 109
      },
      "tipoTarifa": "escalonada_grupo",
      "categoriaId": "aventura_4x4"
    },
    {
      "id": "aventura-sierra-minca-marinka-4x4",
      "categoriaId": "aventura_4x4",
      "destacado": false,
      "altitud": "650 - 1.350 msnm",
      "dificultad": "baja",
      "duracion": {
        "es": "6 horas",
        "en": "6 hours",
        "fr": "6 heures",
        "de": "6 Stunden"
      },
      "titulos": {
        "es": "Sierra Minca & Cascada Marinka en Vehículo (4x4 / ATV)",
        "en": "Sierra Minca & Marinka Waterfall by Vehicle (4x4 / ATV)",
        "fr": "Sierra Minca & Cascade Marinka en Véhicule (4x4 / Quad)",
        "de": "Sierra Minca & Marinka-Wasserfall im Fahrzeug (4x4 / Quad)"
      },
      "resumen": {
        "es": "Tarde de aventura en vehículo hacia las aguas sagradas de Marinka y atardecer en Sierra Minca con cóctel, hamacas gigantes, Manos Gigantes y piscina. Tarifa base según tipo de vehículo (4x4, moto o cuatrimoto).",
        "en": "Afternoon vehicle adventure to Marinka Waterfall and sunset at Sierra Minca with welcome cocktail, giant hammocks, Giant Hands, and pool. Base rate; varies by vehicle type (4x4, moto, or ATV).",
        "fr": "Après-midi d’aventure en véhicule vers la cascade Marinka et coucher de soleil à Sierra Minca avec cocktail, hamacs géants, Mains Géantes et piscine. Tarif de base selon le véhicule (4x4, moto ou quad).",
        "de": "Nachmittagsabenteuer im Fahrzeug zum Marinka-Wasserfall und Sonnenuntergang in Sierra Minca mit Cocktail, Riesenhängematten, Riesen-Händen und Pool. Basispreis; variiert je nach Fahrzeugtyp (4x4, Motorrad oder Quad)."
      },
      "incluye": {
        "es": [
          "Transporte en vehículo (4x4/ATV)",
          "Guía",
          "Seguro todo riesgo",
          "Desayuno o almuerzo",
          "Cóctel de bienvenida",
          "Entradas (Marinka, Sierra Minca, piscina, hamacas y Manos Gigantes)"
        ],
        "en": [
          "Vehicle transport (4x4/ATV)",
          "Guide",
          "All-risk insurance",
          "Breakfast or lunch",
          "Welcome cocktail",
          "Entrance fees (Marinka, Sierra Minca, pool, hammocks & Giant Hands)"
        ],
        "fr": [
          "Transport en véhicule (4x4/Quad)",
          "Guide",
          "Assurance tous risques",
          "Petit-déjeuner ou déjeuner",
          "Cocktail de bienvenue",
          "Entrées (Marinka, Sierra Minca, piscine, hamacs et Mains Géantes)"
        ],
        "de": [
          "Fahrzeugtransfer (4x4/Quad)",
          "Guide",
          "Vollkaskoversicherung",
          "Frühstück oder Mittagessen",
          "Begrüßungscocktail",
          "Eintritte (Marinka, Sierra Minca, Pool, Hängematten & Riesen-Hände)"
        ]
      },
      "tipoTarifa": "escalonada_grupo",
      "preciosCOP": {
        "pax1": 580000,
        "pax2": 1000000,
        "pax3": 1200000,
        "pax4": 1400000
      },
      "preciosUSD": {
        "pax1": 141,
        "pax2": 242,
        "pax3": 290,
        "pax4": 339
      },
      "itinerario": [
        {
          "hora": "02:00 PM",
          "titulo": {
            "es": "Salida desde Minca",
            "en": "Departure from Minca",
            "fr": "Départ de Minca",
            "de": "Abfahrt von Minca"
          },
          "detalle": {
            "es": "Encuentro en la oficina Expedition Minca, registro y traslado en vehículo hacia la Cascada Marinka.",
            "en": "Meet at Expedition Minca office, check-in, and vehicle transfer to Marinka Waterfall.",
            "fr": "Rendez-vous au bureau Expedition Minca, enregistrement et transfert vers la cascade Marinka.",
            "de": "Treffen im Büro Expedition Minca, Registrierung und Fahrt zum Marinka-Wasserfall."
          }
        },
        {
          "hora": "02:30 PM",
          "titulo": {
            "es": "Baño en Cascada Marinka",
            "en": "Swim at Marinka Waterfall",
            "fr": "Baignade à la Cascade Marinka",
            "de": "Baden am Marinka-Wasserfall"
          },
          "detalle": {
            "es": "Conexión y baño recreativo en las aguas sagradas provenientes de la Sierra Nevada.",
            "en": "Nature connection and recreational swim in the sacred waters of the Sierra Nevada.",
            "fr": "Connexion avec la nature et baignade dans les eaux sacrées de la Sierra Nevada.",
            "de": "Naturverbindung und Bad im heiligen Wasser der Sierra Nevada."
          }
        },
        {
          "hora": "03:40 PM",
          "titulo": {
            "es": "Ascenso hacia Sierra Minca",
            "en": "Ascent to Sierra Minca",
            "fr": "Montée vers Sierra Minca",
            "de": "Fahrt nach Sierra Minca"
          },
          "detalle": {
            "es": "Recorrido entre cafetales y paisajes de montaña rumbo a Sierra Minca.",
            "en": "Scenic ride through coffee plantations and mountain landscapes toward Sierra Minca.",
            "fr": "Trajet panoramique à travers les caféiers et montagnes vers Sierra Minca.",
            "de": "Panoramafahrt durch Kaffeeplantagen und Berglandschaften nach Sierra Minca."
          }
        },
        {
          "hora": "05:00 PM",
          "titulo": {
            "es": "Atardecer, Cóctel y Manos Gigantes",
            "en": "Sunset, Cocktail & Giant Hands",
            "fr": "Coucher de Soleil, Cocktail & Mains Géantes",
            "de": "Sonnenuntergang, Cocktail & Riesen-Hände"
          },
          "detalle": {
            "es": "Cóctel de bienvenida en Sierra Minca, acceso a hamacas colgantes, Manos Gigantes, piscina y miradores.",
            "en": "Welcome cocktail at Sierra Minca with access to giant hanging hammocks, Giant Hands, pool, and viewpoints.",
            "fr": "Cocktail de bienvenue à Sierra Minca avec hamacs géants, Mains Géantes, piscine et belvédères.",
            "de": "Begrüßungscocktail in Sierra Minca mit Zugang zu Riesenhängematten, Riesen-Händen, Pool und Aussichtspunkten."
          }
        },
        {
          "hora": "07:00 PM",
          "titulo": {
            "es": "Regreso a Minca",
            "en": "Return to Minca",
            "fr": "Retour à Minca",
            "de": "Rückkehr nach Minca"
          },
          "detalle": {
            "es": "Llegada a la oficina principal de Expedition Minca para cerrar la experiencia.",
            "en": "Arrival back at the main Expedition Minca office.",
            "fr": "Arrivée au bureau principal d’Expedition Minca.",
            "de": "Rückkehr zum Hauptbüro von Expedition Minca."
          }
        }
      ]
    },
    {
      "id": "aventura-amanecer-cerro-kennedy-4x4",
      "categoriaId": "aventura_4x4",
      "destacado": false,
      "altitud": "2.800 msnm",
      "dificultad": "baja",
      "duracion": {
        "es": "7 horas",
        "en": "7 hours",
        "fr": "7 heures",
        "de": "7 Stunden"
      },
      "titulos": {
        "es": "Amanecer en Cerro Kennedy en Vehículo (4x4 / ATV)",
        "en": "Sunrise at Cerro Kennedy by Vehicle (4x4 / ATV)",
        "fr": "Lever du Soleil au Cerro Kennedy en Véhicule (4x4 / Quad)",
        "de": "Sonnenaufgang am Cerro Kennedy im Fahrzeug (4x4 / Quad)"
      },
      "resumen": {
        "es": "Ascenso temprano en vehículo hasta los 2.800 msnm para contemplar el amanecer frente a los picos nevados Cristóbal Colón y Simón Bolívar. Tarifa base según tipo de vehículo (4x4, moto o cuatrimoto).",
        "en": "Early vehicle ascent to 2,800 m.a.s.l. to witness sunrise facing the snow-capped peaks of the Sierra Nevada de Santa Marta. Base rate; varies by vehicle type (4x4, moto, or ATV).",
        "fr": "Montée matinale en véhicule jusqu’à 2 800 m pour admirer le lever du soleil face aux sommets enneigés de la Sierra Nevada. Tarif de base selon le véhicule (4x4, moto ou quad).",
        "de": "Frühe Fahrzeugauffahrt auf 2.800 m Höhe zum Sonnenaufgang vor den schneebedeckten Gipfeln der Sierra Nevada. Basispreis; variiert je nach Fahrzeugtyp (4x4, Motorrad oder Quad)."
      },
      "incluye": {
        "es": [
          "Transporte en vehículo (4x4/ATV)",
          "Guía",
          "Seguro todo riesgo",
          "Desayuno y refrigerio",
          "Bebidas calientes",
          "Visita al Parque Nacional Sierra Nevada y miradores"
        ],
        "en": [
          "Vehicle transport (4x4/ATV)",
          "Guide",
          "All-risk insurance",
          "Breakfast & snack",
          "Hot drinks",
          "Sierra Nevada National Park visit & viewpoints"
        ],
        "fr": [
          "Transport en véhicule (4x4/Quad)",
          "Guide",
          "Assurance tous risques",
          "Petit-déjeuner et collation",
          "Boissons chaudes",
          "Visite du Parc National Sierra Nevada et belvédères"
        ],
        "de": [
          "Fahrzeugtransfer (4x4/Quad)",
          "Guide",
          "Vollkaskoversicherung",
          "Frühstück & Snack",
          "Heißgetränke",
          "Besuch des Nationalparks Sierra Nevada & Aussichtspunkte"
        ]
      },
      "tipoTarifa": "escalonada_grupo",
      "preciosCOP": {
        "pax1": 950000,
        "pax2": 1450000,
        "pax3": 1750000,
        "pax4": 1950000
      },
      "preciosUSD": {
        "pax1": 230,
        "pax2": 350,
        "pax3": 423,
        "pax4": 475
      },
      "itinerario": [
        {
          "hora": "04:00 AM",
          "titulo": {
            "es": "Salida en 4x4 desde Minca",
            "en": "4x4 Departure from Minca",
            "fr": "Départ en 4x4 depuis Minca",
            "de": "4x4-Abfahrt von Minca"
          },
          "detalle": {
            "es": "Encuentro en la oficina Expedition Minca, registro y ascenso en vehículo hacia la alta montaña.",
            "en": "Meet at Expedition Minca office, check-in, and vehicle ascent into the high sierra.",
            "fr": "Rendez-vous au bureau Expedition Minca, enregistrement et montée en véhicule.",
            "de": "Treffen im Büro Expedition Minca, Registrierung und Auffahrt ins Hochgebirge."
          }
        },
        {
          "hora": "06:00 AM",
          "titulo": {
            "es": "Amanecer en Cerro Kennedy (2.800 msnm)",
            "en": "Sunrise at Cerro Kennedy (2,800 m)",
            "fr": "Lever du Soleil au Cerro Kennedy (2 800 m)",
            "de": "Sonnenaufgang am Cerro Kennedy (2.800 m)"
          },
          "detalle": {
            "es": "Contemplación del amanecer frente al Pico Colón (Gonawindúa, 5.775 msnm) con refrigerio y bebida caliente.",
            "en": "Watch the sunrise facing Pico Colón (Gonawindúa, 5,775 m) with hot drinks and snacks.",
            "fr": "Observation du lever du soleil face au Pico Colón (5 775 m) avec boisson chaude et collation.",
            "de": "Sonnenaufgang vor dem Pico Colón (5.775 m) mit Heißgetränk und Snack."
          }
        },
        {
          "hora": "08:00 AM",
          "titulo": {
            "es": "Desayuno de Montaña",
            "en": "Mountain Breakfast",
            "fr": "Petit-déjeuner en Montagne",
            "de": "Bergfrühstück"
          },
          "detalle": {
            "es": "Desayuno típico en la montaña antes de iniciar el descenso.",
            "en": "Traditional mountain breakfast before starting the descent.",
            "fr": "Petit-déjeuner traditionnel en montagne avant la descente.",
            "de": "Traditionelles Bergfrühstück vor der Rückfahrt."
          }
        },
        {
          "hora": "09:30 AM",
          "titulo": {
            "es": "Descenso hacia Minca",
            "en": "Descent to Minca",
            "fr": "Descente vers Minca",
            "de": "Rückfahrt nach Minca"
          },
          "detalle": {
            "es": "Regreso panorámico por la ruta de montaña hasta Minca (llegada aprox. 11:30 AM).",
            "en": "Scenic mountain descent back to Minca office (arrival approx. 11:30 AM).",
            "fr": "Descente panoramique jusqu’au bureau à Minca (arrivée vers 11h30).",
            "de": "Panoramarückfahrt zum Büro in Minca (Ankunft ca. 11:30 Uhr)."
          }
        }
      ]
    }
  ],
  "tituloSeccion": {
    "de": "Entdecke Unsere Expeditionen Schritt für Schritt",
    "en": "Explore Our Expeditions Step by Step",
    "es": "Explora Nuestras Expediciones Paso a Paso",
    "fr": "Explorez Nos Expéditions Étape par Étape"
  },
  "subtituloSeccion": {
    "de": "Wähle deine Gruppengröße, deine Währung und öffne den Stundenplan. Direkt über WhatsApp buchen ohne Gebühren.",
    "en": "Select your group size, choose your currency, and expand the hour-by-hour itinerary. Book directly via WhatsApp with zero fees.",
    "es": "Selecciona cuántos viajan, elige tu moneda y despliega el itinerario hora a hora. Reserva directo por WhatsApp sin intermediarios.",
    "fr": "Sélectionnez la taille du groupe, votre devise et dépliez l''itinéraire heure par heure. Réservez directement sur WhatsApp."
  }
}'::jsonb,
  true
)
WHERE id = '63a304f1-fa0b-477c-bd48-a88526d29c60';
