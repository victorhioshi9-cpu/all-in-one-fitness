/**
 * techniqueGuides.ts - Guías de técnica escritas (pasos, errores, respiración)
 * por patrón de movimiento, más notas por variante de ejercicio.
 * Texto orientativo de carácter general; ajusta la carga a tu nivel y consulta a
 * un profesional si tienes lesiones o dolor.
 */
import { EXERCISE_PATTERN } from "./patterns";

export interface TechniqueGuide {
  steps: string[];
  mistakes: string[];
  breathing: string;
  tip?: string;
}

export const GUIDES: Record<string, TechniqueGuide> = {
  squat: {
    steps: [
      "Pies a la anchura de los hombros, puntas ligeramente hacia fuera. Abdomen firme y pecho alto.",
      "Empieza el movimiento llevando la cadera atrás y abajo, como si te sentaras en una silla.",
      "Baja controlado hasta que los muslos queden paralelos al suelo (o lo máximo que tu movilidad permita sin redondear la espalda).",
      "Empuja el suelo con todo el pie y sube estirando cadera y rodillas a la vez."
    ],
    mistakes: [
      "Las rodillas se van hacia dentro: empújalas en la dirección de las puntas de los pies.",
      "Los talones se levantan: reparte el peso en todo el pie y revisa tu movilidad de tobillo.",
      "La espalda se redondea al fondo: baja solo hasta donde la mantengas neutra."
    ],
    breathing: "Inspira al bajar, aguanta el aire con el abdomen firme y exhala al subir.",
    tip: "Mira al frente o ligeramente al suelo, sin doblar el cuello."
  },
  hinge: {
    steps: [
      "Pies a la anchura de la cadera, barra o mancuernas pegadas a los muslos.",
      "Lleva la cadera hacia atrás (como cerrar una puerta con el glúteo) con las rodillas apenas flexionadas.",
      "Baja el torso con la espalda recta; la carga se desliza pegada a las piernas hasta media espinilla.",
      "Empuja la cadera hacia delante y aprieta los glúteos arriba para volver a estar erguido."
    ],
    mistakes: [
      "Redondear la espalda baja: reduce el recorrido y mantén el pecho abierto.",
      "Convertirlo en una sentadilla (doblar demasiado las rodillas).",
      "Separar la barra del cuerpo: debe rozar muslos y espinillas."
    ],
    breathing: "Inspira y aguanta el aire al bajar; exhala al llegar arriba.",
    tip: "Piensa en 'cadera atrás', no en 'inclinarte hacia delante'."
  },
  lunge: {
    steps: [
      "Da un paso largo hacia delante (o parte de una zancada fija) con el torso erguido.",
      "Baja la cadera en vertical hasta que ambas rodillas formen unos 90°.",
      "La rodilla delantera sigue la línea del pie; la trasera baja casi hasta rozar el suelo.",
      "Empuja con el talón delantero para volver arriba."
    ],
    mistakes: [
      "Inclinarte hacia delante: mantén el pecho alto.",
      "Que la rodilla delantera se hunda hacia dentro.",
      "Paso demasiado corto: castiga la rodilla; alarga la zancada."
    ],
    breathing: "Inspira al bajar y exhala al empujar para subir.",
    tip: "Mira un punto fijo a la altura de los ojos para mejorar el equilibrio."
  },
  bulgarian: {
    steps: [
      "Apoya el empeine trasero en un banco y da un paso largo hacia delante.",
      "Mantén el torso erguido y baja en vertical hasta que el muslo delantero quede casi paralelo.",
      "La rodilla delantera sigue la línea del pie, sin hundirse hacia dentro.",
      "Empuja con el talón delantero para subir; el pie trasero solo acompaña."
    ],
    mistakes: [
      "Colocar el pie delantero demasiado cerca del banco.",
      "Apoyarte en la pierna de atrás: el trabajo es de la delantera.",
      "Inclinar el torso y perder el equilibrio."
    ],
    breathing: "Inspira al bajar y exhala al subir.",
    tip: "Empieza sin peso hasta dominar el equilibrio."
  },
  ohp: {
    steps: [
      "De pie, pies a la anchura de los hombros; barra o mancuernas a la altura de los hombros, codos ligeramente por delante.",
      "Aprieta glúteos y abdomen para no arquear la espalda baja.",
      "Empuja la carga en línea recta hacia arriba hasta estirar los brazos sin bloquear de golpe los codos.",
      "Baja controlado hasta los hombros."
    ],
    mistakes: [
      "Arquear la zona lumbar: aprieta glúteos y abdomen.",
      "Empujar la barra hacia delante en vez de en línea recta.",
      "Encoger los hombros hacia las orejas: aleja los hombros del cuello."
    ],
    breathing: "Inspira antes de empujar, exhala al pasar la zona más difícil.",
    tip: "Cuando la barra pasa la frente, mete ligeramente la cabeza 'por la ventana'."
  },
  curl: {
    steps: [
      "De pie, brazos estirados a los lados, codos pegados al torso.",
      "Flexiona los codos subiendo la carga hacia los hombros sin balancear el cuerpo.",
      "Aprieta el bíceps arriba un instante.",
      "Baja controlado en 2–3 segundos hasta estirar casi del todo el brazo."
    ],
    mistakes: [
      "Balancear el torso para 'lanzar' el peso: baja la carga.",
      "Adelantar los codos hacia arriba durante la subida.",
      "Bajar de golpe: la fase de bajada también hace crecer el músculo."
    ],
    breathing: "Exhala al subir, inspira al bajar.",
    tip: "Si necesitas balancearte, el peso es demasiado alto."
  },
  bentRow: {
    steps: [
      "Inclina el torso unos 45° con la espalda recta, rodillas ligeramente flexionadas y brazos colgando.",
      "Tira de la carga hacia el abdomen llevando los codos hacia atrás, pegados al cuerpo.",
      "Junta las escápulas un segundo arriba.",
      "Baja controlado hasta estirar los brazos sin perder la postura."
    ],
    mistakes: [
      "Redondear la espalda: baja el peso y mira al suelo, cuello neutro.",
      "Ayudarte con el impulso del torso.",
      "Tirar con los brazos y no con la espalda: piensa en 'llevar los codos al bolsillo'."
    ],
    breathing: "Exhala al tirar, inspira al bajar.",
    tip: "Imagina que sostienes un lápiz entre los omóplatos al llegar arriba."
  },
  uprightRow: {
    steps: [
      "De pie con la carga delante de los muslos y agarre algo más ancho que los hombros.",
      "Sube la carga pegada al cuerpo dirigiendo los codos hacia arriba y los lados.",
      "Detente cuando los codos lleguen a la altura de los hombros.",
      "Baja controlado."
    ],
    mistakes: [
      "Subir los codos por encima de los hombros: puede irritar el hombro.",
      "Agarre demasiado cerrado.",
      "Impulsarte con el cuerpo."
    ],
    breathing: "Exhala al subir, inspira al bajar.",
    tip: "Si notas molestia en el hombro, usa mancuernas o cambia por elevaciones laterales."
  },
  facePull: {
    steps: [
      "Polea a la altura de la cara, cuerda en las manos y brazos estirados al frente.",
      "Tira de la cuerda hacia la cara abriendo los codos hacia los lados y arriba.",
      "Junta las escápulas y rota los hombros hacia fuera al final.",
      "Vuelve controlado sin que el peso te arrastre."
    ],
    mistakes: [
      "Usar demasiado peso y tirar con el cuerpo hacia atrás.",
      "Codos bajos: deben quedar altos, a la altura de las manos.",
      "Encoger los hombros hacia las orejas."
    ],
    breathing: "Exhala al tirar, inspira al volver.",
    tip: "Es un ejercicio de postura: ligero, repeticiones altas (12–15)."
  },
  pushdown: {
    steps: [
      "De pie frente a la polea alta, codos pegados al torso y antebrazos paralelos al suelo.",
      "Empuja hacia abajo estirando los codos hasta extender del todo el brazo.",
      "Aprieta el tríceps un instante abajo.",
      "Sube controlado hasta que los antebrazos queden en horizontal."
    ],
    mistakes: [
      "Despegar los codos del cuerpo.",
      "Inclinarte sobre la barra para empujar con el peso del cuerpo.",
      "Subir demasiado la barra y perder la tensión."
    ],
    breathing: "Exhala al empujar, inspira al subir.",
    tip: "Solo se mueven los antebrazos; los codos quedan quietos como bisagras."
  },
  calfRaise: {
    steps: [
      "De pie con las puntas de los pies apoyadas (en un escalón mejora el recorrido) y las rodillas casi rectas.",
      "Sube lo más alto posible sobre las puntas.",
      "Aguanta 1 segundo arriba apretando los gemelos.",
      "Baja despacio hasta estirar el talón por debajo del escalón."
    ],
    mistakes: [
      "Rebotar sin pausa arriba ni abajo.",
      "Recorrido corto: sube y baja al máximo.",
      "Doblar las rodillas para ayudarte."
    ],
    breathing: "Exhala al subir, inspira al bajar.",
    tip: "Los gemelos responden bien a pausas largas y repeticiones altas."
  },
  swing: {
    steps: [
      "Pies más anchos que la cadera, pesa delante; bisagra de cadera con la espalda recta.",
      "Lleva la pesa hacia atrás entre las piernas, con los brazos pegados a los muslos.",
      "Empuja la cadera hacia delante con fuerza: la pesa sube por el impulso, no por los brazos.",
      "Deja caer la pesa y repite fluido con la bisagra."
    ],
    mistakes: [
      "Hacer sentadillas en vez de bisagra de cadera.",
      "Levantar la pesa con los hombros.",
      "Hiperextender la espalda arriba: termina con glúteos apretados y cuerpo recto."
    ],
    breathing: "Exhala fuerte al empujar la cadera, inspira al dejar caer la pesa.",
    tip: "Aprende primero la bisagra de cadera con peso muerto rumano."
  },
  lateralRaise: {
    steps: [
      "De pie con una mancuerna en cada mano, codos ligeramente flexionados.",
      "Sube los brazos hacia los lados hasta la altura de los hombros (vista de frente).",
      "Haz una pausa breve arriba.",
      "Baja controlado en 2–3 segundos."
    ],
    mistakes: [
      "Subir por encima de los hombros y encoger el cuello.",
      "Balancear el cuerpo para subir el peso.",
      "Dejar caer las mancuernas: la bajada controla el trabajo."
    ],
    breathing: "Exhala al subir, inspira al bajar.",
    tip: "Piensa en llevar los codos hacia fuera, no las manos."
  },
  jumpingJack: {
    steps: [
      "De pie con los pies juntos y los brazos pegados al cuerpo.",
      "Salta abriendo las piernas y llevando los brazos por encima de la cabeza.",
      "Salta de nuevo para volver a la posición inicial.",
      "Mantén un ritmo constante y aterriza suave sobre la punta del pie."
    ],
    mistakes: [
      "Aterrizar con las piernas rígidas.",
      "Hombros tensos hacia las orejas.",
      "Ritmo tan alto que pierdas la técnica."
    ],
    breathing: "Respira de forma rítmica y continua, sin aguantar el aire.",
    tip: "Si tienes molestias en rodillas o espalda, cámbialo por una versión sin salto."
  },
  pushup: {
    steps: [
      "Manos algo más anchas que los hombros, cuerpo recto de cabeza a talones.",
      "Aprieta abdomen y glúteos para que la cadera no se hunda.",
      "Baja el pecho hacia el suelo con los codos a unos 45° del cuerpo.",
      "Empuja el suelo hasta estirar los brazos."
    ],
    mistakes: [
      "Cadera hundida o levantada: mantén una línea recta.",
      "Codos abiertos a 90° (castiga el hombro).",
      "Recorrido corto: baja hasta casi tocar el suelo."
    ],
    breathing: "Inspira al bajar, exhala al empujar.",
    tip: "Si aún no puedes, apoya las manos en una superficie elevada o las rodillas en el suelo."
  },
  plank: {
    steps: [
      "Apoya antebrazos y puntas de los pies; codos justo bajo los hombros.",
      "Cuerpo recto de la cabeza a los talones.",
      "Aprieta abdomen y glúteos y empuja el suelo con los antebrazos.",
      "Mantén la posición respirando con calma."
    ],
    mistakes: [
      "Cadera caída: se carga la espalda baja.",
      "Cadera demasiado alta.",
      "Aguantar la respiración."
    ],
    breathing: "Respira de forma lenta y continua durante todo el tiempo.",
    tip: "Mejor 3 series cortas con buena técnica que una larga con la espalda hundida."
  },
  pullup: {
    steps: [
      "Cuélgate de la barra con los brazos estirados y los hombros 'activos' (lejos de las orejas).",
      "Tira llevando los codos hacia abajo y atrás hasta que la barbilla supere la barra.",
      "Baja controlado hasta estirar del todo los brazos.",
      "Evita balancearte; mantén el abdomen firme."
    ],
    mistakes: [
      "Usar impulso de piernas (kipping) sin dominar la base.",
      "Recorrido incompleto: baja hasta estirar los brazos.",
      "Encoger los hombros: lleva los omóplatos hacia abajo."
    ],
    breathing: "Exhala al subir, inspira al bajar.",
    tip: "Si no llegas, usa banda elástica o negativas lentas (subir con ayuda y bajar despacio)."
  },
  dips: {
    steps: [
      "Sujeta las barras con los brazos estirados y el pecho alto.",
      "Baja flexionando los codos hasta unos 90°, con el torso ligeramente inclinado adelante.",
      "Mantén los codos cerca del cuerpo.",
      "Empuja hasta estirar los brazos sin bloquear de golpe."
    ],
    mistakes: [
      "Bajar demasiado, hombros muy por debajo de los codos.",
      "Abrir los codos hacia los lados.",
      "Balancear las piernas."
    ],
    breathing: "Inspira al bajar, exhala al empujar.",
    tip: "Más inclinación del torso = más pecho; más vertical = más tríceps."
  },
  hangingLegRaise: {
    steps: [
      "Cuélgate de la barra con los hombros activados y el cuerpo quieto.",
      "Sube las piernas (rectas o flexionadas) llevando la pelvis hacia las costillas.",
      "Llega a la horizontal o más arriba sin balanceo.",
      "Baja despacio sin dejar caer las piernas."
    ],
    mistakes: [
      "Balancearte para coger impulso.",
      "Subir solo con los flexores de la cadera: curva la pelvis al subir.",
      "Soltar las piernas de golpe."
    ],
    breathing: "Exhala al subir, inspira al bajar.",
    tip: "Empieza con las rodillas flexionadas hasta ganar control."
  },
  benchPress: {
    steps: [
      "Tumbado, pies firmes en el suelo, omóplatos juntos y abajo, ligero arco natural.",
      "Agarre algo más ancho que los hombros; saca la barra del soporte con los brazos estirados.",
      "Baja controlado hasta rozar el pecho (a la altura de los pezones), codos a unos 45–60°.",
      "Empuja en línea ligeramente hacia atrás hasta estirar los brazos."
    ],
    mistakes: [
      "Rebotar la barra en el pecho.",
      "Codos abiertos a 90°: castiga los hombros.",
      "Despegar glúteos o cabeza del banco."
    ],
    breathing: "Inspira al bajar, exhala al empujar.",
    tip: "Pide un seguro o ayuda cuando uses cargas altas."
  },
  inclinePress: {
    steps: [
      "Banco inclinado a 30–45°, omóplatos juntos y pies firmes.",
      "Baja la carga controlada hacia la parte alta del pecho, codos a unos 45–60°.",
      "Empuja hacia arriba hasta estirar los brazos.",
      "Mantén los hombros hacia atrás y abajo durante todo el movimiento."
    ],
    mistakes: [
      "Inclinación excesiva: pasa a ser un press de hombros.",
      "Rebotar la barra.",
      "Despegar la espalda del banco."
    ],
    breathing: "Inspira al bajar, exhala al empujar.",
    tip: "30° suele ser suficiente para trabajar el pecho superior."
  },
  chestMachine: {
    steps: [
      "Ajusta el asiento: los agarres a la altura del pecho y la espalda apoyada.",
      "Empuja los agarres al frente hasta estirar los brazos sin bloquear codos.",
      "Aprieta el pecho un instante.",
      "Vuelve controlado sin dejar caer la pila de pesas."
    ],
    mistakes: [
      "Despegar la espalda del respaldo.",
      "Levantar los hombros hacia las orejas.",
      "Soltar el peso en la vuelta."
    ],
    breathing: "Exhala al empujar, inspira al volver.",
    tip: "Buena opción segura para empezar: la máquina guía el recorrido."
  },
  seatedOhp: {
    steps: [
      "Ajusta el asiento para que los agarres queden a la altura de los hombros.",
      "Espalda apoyada y abdomen firme.",
      "Empuja hacia arriba hasta estirar casi del todo los brazos.",
      "Baja controlado hasta que los codos queden a unos 90°."
    ],
    mistakes: [
      "Arquear la espalda baja al empujar.",
      "Subir los hombros hacia las orejas.",
      "Bajar a medias: mantén el recorrido completo."
    ],
    breathing: "Exhala al empujar, inspira al bajar.",
    tip: "Mantén la espalda pegada al respaldo."
  },
  legPress: {
    steps: [
      "Espalda y cadera pegadas al respaldo; pies a la anchura de los hombros en la plataforma.",
      "Libera el seguro y baja flexionando las rodillas hasta unos 90° (sin despegar la cadera).",
      "Empuja la plataforma con todo el pie hasta casi estirar las piernas.",
      "No bloquees las rodillas arriba y vuelve controlado."
    ],
    mistakes: [
      "Despegar la cadera y redondear la espalda baja al fondo.",
      "Bloquear las rodillas de golpe arriba.",
      "Rodillas hacia dentro: sigue la línea de los pies."
    ],
    breathing: "Inspira al bajar, exhala al empujar.",
    tip: "Pies más altos = más glúteo e isquios; más bajos = más cuádriceps."
  },
  legExtension: {
    steps: [
      "Ajusta el respaldo y el rodillo: debe quedar sobre el empeine/tobillo.",
      "Extiende las rodillas hasta estirar la pierna.",
      "Aprieta el cuádriceps 1 segundo arriba.",
      "Baja controlado sin dejar caer el peso."
    ],
    mistakes: [
      "Usar impulso para subir el peso.",
      "Bloquear las rodillas de forma brusca.",
      "Levantar la cadera del asiento."
    ],
    breathing: "Exhala al extender, inspira al bajar.",
    tip: "Cuida la carga: es un ejercicio de aislamiento para la rodilla."
  },
  legCurl: {
    steps: [
      "Tumbado boca abajo (o sentado según la máquina), rodillo sobre los tobillos.",
      "Flexiona las rodillas llevando los talones hacia los glúteos.",
      "Aprieta los isquios arriba.",
      "Baja controlado sin dejar caer el peso."
    ],
    mistakes: [
      "Levantar la cadera del banco.",
      "Usar impulso o rebote.",
      "Bajar rápido sin controlar."
    ],
    breathing: "Exhala al flexionar, inspira al bajar.",
    tip: "Piensa en acercar los talones a los glúteos, no en subir el peso."
  },
  seatedRow: {
    steps: [
      "Siéntate con el pecho alto, rodillas ligeramente flexionadas y brazos estirados al frente.",
      "Tira de los agarres hacia el abdomen llevando los codos hacia atrás.",
      "Junta las escápulas un segundo.",
      "Vuelve controlado estirando los brazos sin redondear la espalda."
    ],
    mistakes: [
      "Balancear el torso hacia atrás para tirar.",
      "Encoger los hombros.",
      "Dejar que el peso te estire hacia delante con la espalda redondeada."
    ],
    breathing: "Exhala al tirar, inspira al volver.",
    tip: "Imagina que quieres 'exprimir' un limón entre las escápulas."
  },
  latPulldown: {
    steps: [
      "Ajusta el rodillo sobre los muslos y agarra la barra algo más ancha que los hombros.",
      "Inclínate ligeramente atrás con el pecho alto.",
      "Tira de la barra hacia la parte alta del pecho llevando los codos hacia abajo.",
      "Sube controlado hasta estirar los brazos."
    ],
    mistakes: [
      "Tirar de la barra por detrás de la nuca.",
      "Balancear el torso para dar impulso.",
      "Encoger los hombros."
    ],
    breathing: "Exhala al bajar la barra, inspira al subir.",
    tip: "Piensa en llevar los codos al bolsillo, no la barra al pecho."
  },
  skullCrusher: {
    steps: [
      "Tumbado, brazos estirados sobre el pecho con la barra o mancuernas.",
      "Flexiona solo los codos bajando la carga hacia la frente.",
      "Mantén los brazos casi quietos y los codos apuntando al techo.",
      "Extiende los codos para volver arriba."
    ],
    mistakes: [
      "Abrir los codos hacia los lados.",
      "Mover los hombros y convertirlo en un press.",
      "Usar un peso excesivo y perder el control cerca de la cabeza."
    ],
    breathing: "Inspira al bajar, exhala al extender.",
    tip: "Pide ayuda para pasar y recibir la barra con cargas altas."
  },
  hipThrust: {
    steps: [
      "Apoya la parte alta de la espalda en un banco, pies firmes y rodillas a unos 90° arriba.",
      "Empuja el suelo con los talones elevando la cadera.",
      "Termina con la pelvis recogida y los glúteos bien apretados, sin arquear la espalda.",
      "Baja controlado sin apoyar del todo la cadera en el suelo."
    ],
    mistakes: [
      "Arquear la espalda baja al terminar: recoge la pelvis.",
      "Empujar con las puntas en vez de con los talones.",
      "Que las rodillas se vayan hacia dentro."
    ],
    breathing: "Exhala al subir, inspira al bajar.",
    tip: "Mira al frente con la barbilla ligeramente hacia el pecho."
  }
};

/** Detalle propio de cada variante (se muestra sobre la guía del patrón). */
export const VARIANT_NOTE: Record<string, string> = {
  front_squat: "Barra apoyada al frente sobre los hombros, codos altos: trabaja más el cuádriceps y el core.",
  goblet_squat: "Sostén una mancuerna pegada al pecho; ayuda a mantener el torso erguido.",
  hack_squat: "En la máquina, mantén la espalda pegada al respaldo y baja de forma controlada.",
  smith_squat: "En la máquina Smith, adelanta un poco los pies para mantener el torso erguido.",
  romanian_deadlift: "Sin soltar la barra en el suelo; rodillas casi rectas y mucha tensión en los isquios.",
  sumo_deadlift: "Pies muy abiertos y agarre dentro de las piernas; el torso queda más vertical.",
  dumbbell_deadlift: "Mancuernas a los lados de las piernas: buen punto de partida para aprender la bisagra.",
  split_squat: "Sentadilla dividida: pies a distancia fija, sin pasos; baja en vertical.",
  dumbbell_lunge: "Mancuernas a los lados; mantén los hombros relajados.",
  dumbbell_shoulder_press: "Con mancuernas cada brazo trabaja por separado: corrige descompensaciones.",
  hammer_curl: "Agarre neutro (palmas enfrentadas): trabaja más braquial y antebrazo.",
  concentration_curl: "Sentado, codo apoyado en el muslo: máxima concentración en el bíceps.",
  cable_bicep_curl: "La polea mantiene tensión constante durante todo el recorrido.",
  reverse_curl_bar: "Agarre prono (palmas abajo): trabaja antebrazo y braquial.",
  dumbbell_row: "Apoya una mano y la rodilla en el banco; tira de la mancuerna hacia la cadera.",
  single_arm_row: "Trabajo unilateral: mantén el tronco quieto y no gires.",
  tricep_rope_pushdown: "Con cuerda: separa las manos al final para contraer más el tríceps.",
  kettlebell_swing: "La kettlebell llega a la altura del pecho; no es un levantamiento con los brazos.",
  dumbbell_swing: "Igual que con kettlebell pero sujetando una mancuerna con las dos manos.",
  cable_lateral_raise: "Con polea hay tensión constante, incluso abajo.",
  diamond_push_up: "Manos juntas formando un diamante bajo el pecho: más tríceps.",
  wide_push_up: "Manos más anchas que los hombros: más énfasis en el pecho.",
  chin_up: "Agarre supino (palmas hacia ti): más bíceps que en la dominada clásica.",
  towel_pull_up: "Agarre con toallas: trabaja mucho el agarre y los antebrazos.",
  hanging_knee_raise: "Versión más fácil: sube las rodillas flexionadas hacia el pecho.",
  dumbbell_bench_press: "Con mancuernas el recorrido es mayor y cada brazo estabiliza por separado.",
  smith_press: "En máquina Smith la barra va guiada: ajusta bien la posición del banco.",
  decline_press: "En banco declinado se trabaja más la parte baja del pecho; pide seguro.",
  leg_press_narrow: "Pies juntos y bajos: más trabajo de cuádriceps.",
  leg_press_wide: "Pies más anchos: más aductores y glúteos.",
  cable_row: "Polea baja: tira hacia el abdomen manteniendo el tronco fijo.",
  seated_row_machine: "Máquina: apoya el pecho en el soporte y tira con los codos."
};

export function guideForExercise(id: string): { guide: TechniqueGuide; variant?: string } | null {
  const m = EXERCISE_PATTERN[id];
  const g = m && GUIDES[m.pattern];
  return g ? { guide: g, variant: VARIANT_NOTE[id] } : null;
}
