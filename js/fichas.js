// Ficha de cada ejercicio de la rutina: GIF en ExerciseDB V1, equipo, zonas del cuerpo y pasos.
// Las zonas son las de cuerpo.js. Para un ejercicio nuevo, añade aquí su ficha con el mismo id que en tu rutina.
// lados: 2 significa que se hace primero un brazo y luego el otro, con el peso apuntado por brazo.
export const fichas = {
  'inclinado-barra': {
    gif: '3TZduzM', equipo: 'Barra y banco inclinado a 30°, con soportes',
    principal: ['pecho'], secundarios: ['hombroAnt', 'triceps'],
    pasos: [
      'Pon el respaldo a 30° y túmbate con los ojos bajo la barra y los pies firmes en el suelo.',
      'Junta los omóplatos y agarra la barra algo más ancho que los hombros.',
      'Saca la barra y bájala controlando hasta la parte alta del pecho, con los codos a unos 45° del cuerpo.',
      'Empuja hasta casi estirar los brazos, sin despegar los hombros del banco.',
    ],
  },
  'plano-mancuernas': {
    gif: 'SpYC0Kp', equipo: 'Dos mancuernas y banco plano',
    principal: ['pecho'], secundarios: ['hombroAnt', 'triceps'],
    pasos: [
      'Siéntate con las mancuernas en los muslos y túmbate llevándolas a los lados del pecho.',
      'Junta los omóplatos y apoya bien los pies.',
      'Empuja las dos a la vez hasta casi estirar los brazos.',
      'Baja despacio hasta notar el pecho estirado, con los codos a unos 45° y sin forzar el hombro.',
    ],
  },
  'pec-deck': {
    gif: 'v3xmPAR', equipo: 'Máquina pec deck, también llamada contractora de pecho',
    principal: ['pecho'], secundarios: ['hombroAnt'],
    pasos: [
      'Ajusta el asiento para que las manos queden a la altura del pecho.',
      'Apoya la espalda entera y deja los codos un poco doblados.',
      'Junta los brazos delante del pecho y aprieta un segundo.',
      'Vuelve despacio hasta notar el estiramiento, sin que los codos pasen muy atrás.',
    ],
  },
  lateral: {
    gif: 'DsgkuIt', equipo: 'Dos mancuernas ligeras',
    principal: ['hombroLat'], secundarios: ['trapecio'],
    pasos: [
      'De pie, con una mancuerna en cada mano y los codos un poco doblados.',
      'Lleva los brazos 20-30° por delante del cuerpo, no justo a los lados.',
      'Sube sin balancearte y para justo debajo de la altura del hombro.',
      'Baja en 2-3 segundos. Si molesta el hombro, usa 2-3 kg.',
    ],
  },
  'triceps-cabeza': {
    gif: '2IxROQ1', equipo: 'Polea baja con cuerda',
    principal: ['triceps'], secundarios: [],
    pasos: [
      'De espaldas a la polea, coge la cuerda y llévala detrás de la cabeza.',
      'Adelanta un pie, aprieta el abdomen y deja los codos apuntando hacia arriba.',
      'Estira los codos hasta arriba sin mover los brazos.',
      'Baja despacio hasta notar el tríceps estirado, sin arquear la espalda.',
    ],
  },
  cuadriceps: {
    gif: 'my33uHU', equipo: 'Máquina de extensión de cuádriceps',
    principal: ['cuadriceps'], secundarios: [],
    pasos: [
      'Ajusta el respaldo para que la rodilla quede justo en el eje de la máquina.',
      'Pon el rodillo encima de los tobillos y agárrate a los lados.',
      'Estira las piernas y aguanta arriba un segundo.',
      'Baja despacio sin dejar caer las placas.',
    ],
  },
  'crunch-polea': {
    gif: 'WW95auq', equipo: 'Polea alta con cuerda',
    principal: ['abdomen'], secundarios: ['oblicuos'],
    pasos: [
      'De rodillas frente a la polea, sujeta la cuerda a los lados de la cabeza.',
      'Deja la cadera quieta: no te sientes sobre los talones.',
      'Enrolla la espalda llevando los codos hacia los muslos mientras sueltas el aire.',
      'Vuelve despacio hasta estirar el abdomen. Tira con el abdomen, no con los brazos.',
    ],
  },
  'dominada-asistida': {
    gif: 'MaMuGH6', equipo: 'Máquina de dominadas asistidas, con apoyo para las rodillas',
    principal: ['dorsal'], secundarios: ['trapecio', 'biceps', 'antebrazo'],
    pasos: [
      'Elige los kg de ayuda: más peso en la máquina es más fácil.',
      'Agarra la barra algo más ancho que los hombros y apoya las rodillas.',
      'Baja primero los hombros y tira de los codos hacia las costillas hasta pasar la barbilla.',
      'Baja despacio hasta casi estirar los brazos.',
    ],
  },
  jalon: {
    gif: 'xBYcQHj', nota: 'El GIF muestra el agarre supino. Con agarre neutro, el movimiento es el mismo.',
    equipo: 'Máquina de jalón: polea alta con barra, o agarre neutro',
    principal: ['dorsal'], secundarios: ['trapecio', 'biceps', 'antebrazo'],
    pasos: [
      'Ajusta el rodillo sobre los muslos para no levantarte.',
      'Agarra a la anchura de los hombros con las palmas hacia ti, o enfrentadas si usas el neutro.',
      'Saca el pecho y lleva los codos abajo hasta que la barra llegue a la parte alta del pecho.',
      'Sube despacio hasta notar los dorsales estirados.',
    ],
  },
  'remo-polea': {
    gif: 'hvV79Si', equipo: 'Polea baja con asiento y apoyo para los pies',
    principal: ['dorsal', 'trapecio'], secundarios: ['hombroPost', 'biceps', 'antebrazo'],
    pasos: [
      'Siéntate con los pies en los apoyos, las rodillas algo dobladas y la espalda recta.',
      'Tira del agarre hacia el ombligo con los codos cerca del cuerpo.',
      'Junta los omóplatos un segundo.',
      'Estira los brazos despacio, sin echar el cuerpo adelante y atrás.',
    ],
  },
  'pec-deck-inverso': {
    gif: 'myfUsKf', equipo: 'Máquina pec deck, sentado mirando al respaldo',
    principal: ['hombroPost'], secundarios: ['trapecio'],
    pasos: [
      'Siéntate de cara al respaldo, con el pecho apoyado y los agarres a la altura del hombro.',
      'Deja los codos un poco doblados y los hombros bajos.',
      'Abre los brazos hacia atrás hasta que queden en línea con el cuerpo.',
      'Vuelve despacio sin que choquen las placas.',
    ],
  },
  'curl-barra': {
    gif: '25GPyDY', equipo: 'Barra',
    principal: ['biceps'], secundarios: ['antebrazo'],
    pasos: [
      'De pie, agarra la barra con las palmas hacia delante a la anchura de los hombros.',
      'Pega los codos al cuerpo y aprieta el abdomen.',
      'Sube la barra doblando solo los codos.',
      'Baja en 2-3 segundos hasta casi estirar los brazos, sin balancearte.',
    ],
  },
  'curl-femoral': {
    gif: 'Zg3XY7P', nota: 'El GIF muestra la máquina sentada. Si en tu gimnasio es tumbada, también dobla la rodilla contra el rodillo.',
    equipo: 'Máquina de curl femoral',
    principal: ['femoral'], secundarios: ['gemelo'],
    pasos: [
      'Alinea la rodilla con el eje de la máquina y pon el rodillo por encima del talón.',
      'Ajusta el tope de los muslos y agárrate.',
      'Dobla las rodillas llevando los talones hacia el glúteo.',
      'Vuelve despacio hasta casi estirar las piernas, sin levantar la cadera.',
    ],
  },
  'inclinado-mancuernas': {
    gif: 'ns0SIbU', equipo: 'Dos mancuernas y banco inclinado a 30°',
    principal: ['pecho'], secundarios: ['hombroAnt', 'triceps'],
    pasos: [
      'Pon el respaldo a 30° y sube las mancuernas a los lados del pecho ayudándote con los muslos.',
      'Junta los omóplatos y apoya bien los pies.',
      'Empuja hasta casi estirar los brazos, sin chocar las mancuernas.',
      'Baja despacio hasta notar el pecho estirado, con los codos a unos 45°.',
    ],
  },
  fondos: {
    gif: '9WTm7dq', equipo: 'Barras paralelas',
    principal: ['pecho'], secundarios: ['triceps', 'hombroAnt'],
    pasos: [
      'Sujétate con los brazos estirados y los hombros lejos de las orejas.',
      'Inclina un poco el cuerpo hacia delante para cargar más el pecho.',
      'Baja despacio hasta que el brazo quede más o menos paralelo al suelo, no más.',
      'Empuja hasta arriba sin encoger los hombros.',
    ],
  },
  'cruce-bajo': {
    gif: 'FVmZVhk', equipo: 'Dos poleas bajas con agarres',
    principal: ['pecho'], secundarios: ['hombroAnt'],
    pasos: [
      'Ponte en el centro con un agarre en cada mano y un pie adelantado.',
      'Empieza con los brazos abajo y abiertos, y los codos un poco doblados.',
      'Sube y junta las manos delante del pecho, y aprieta un segundo.',
      'Baja despacio por el mismo camino, sin perder la posición de los hombros.',
    ],
  },
  'triceps-polea': {
    gif: '3ZflifB', nota: 'El GIF usa barra. Con cuerda se hace igual, separando las puntas abajo.',
    equipo: 'Polea alta con barra o cuerda',
    principal: ['triceps'], secundarios: [],
    pasos: [
      'De pie frente a la polea, con los codos pegados al cuerpo.',
      'Empuja hacia abajo hasta estirar los brazos y aprieta un segundo.',
      'Sube despacio hasta que el antebrazo pase un poco de la horizontal.',
      'Mueve solo los codos: los hombros se quedan quietos.',
    ],
  },
  rodillas: {
    gif: 'nCU1Ekp', nota: 'El GIF muestra el crunch inverso, una de tus dos opciones.',
    equipo: 'Esterilla para el crunch inverso, o barra para colgarte si haces elevación de rodillas',
    principal: ['abdomen'], secundarios: ['oblicuos'],
    pasos: [
      'Crunch inverso: túmbate con las rodillas dobladas y las manos apoyadas en el suelo.',
      'Lleva las rodillas al pecho y despega la cadera enrollando la parte baja de la espalda.',
      'Baja despacio sin que la espalda se arquee.',
      'Si haces elevación de rodillas, cuélgate y súbelas igual, enrollando la cadera y sin balancearte.',
    ],
  },
  'dominada-negativa': {
    gif: 'MaMuGH6', nota: 'El GIF es de la dominada asistida. ExerciseDB no tiene la dominada negativa: para esa, sigue el último paso.',
    equipo: 'Máquina de dominadas asistidas. Para las negativas, barra de dominadas y un cajón',
    principal: ['dorsal'], secundarios: ['trapecio', 'biceps', 'antebrazo'],
    pasos: [
      'Asistida: elige los kg de ayuda, agarra la barra y apoya las rodillas.',
      'Tira de los codos hacia las costillas hasta pasar la barbilla.',
      'Baja despacio hasta casi estirar los brazos.',
      'Negativa: súbete al cajón para empezar con la barbilla sobre la barra y baja en 5 segundos. Vuelve a subir con el cajón, no a pulso.',
    ],
  },
  'jalon-unilateral': {
    gif: 'U5INZY6', lados: 2, equipo: 'Polea alta con un agarre individual',
    principal: ['dorsal'], secundarios: ['trapecio', 'biceps', 'antebrazo'],
    pasos: [
      'Coge el agarre con una mano y deja el brazo estirado hacia la polea.',
      'Aprieta el abdomen para que el cuerpo no gire.',
      'Lleva el codo hacia la cadera y aprieta un segundo.',
      'Sube despacio hasta estirar el dorsal. Haz todas las repeticiones y cambia de brazo.',
    ],
  },
  'remo-apoyado': {
    gif: '7I6LNUG', nota: 'El GIF muestra la máquina. Si no la tienes, sirve con mancuernas, tumbado boca abajo en un banco inclinado.',
    equipo: 'Máquina de remo con apoyo para el pecho',
    principal: ['dorsal', 'trapecio'], secundarios: ['hombroPost', 'biceps', 'antebrazo'],
    pasos: [
      'Ajusta el asiento para que el apoyo quede en el pecho y llegues a los agarres con los brazos estirados.',
      'Mantén el pecho pegado al apoyo todo el tiempo.',
      'Tira de los codos hacia atrás y junta los omóplatos un segundo.',
      'Estira los brazos despacio.',
    ],
  },
  'curl-martillo': {
    gif: '2NpxjC1', equipo: 'Dos mancuernas',
    principal: ['biceps'], secundarios: ['antebrazo'],
    pasos: [
      'De pie, con las mancuernas a los lados y las palmas mirándose.',
      'Pega los codos al cuerpo.',
      'Sube sin girar la muñeca.',
      'Baja en 2-3 segundos, sin balancearte.',
    ],
  },
  prensa: {
    gif: '10Z2DXU', equipo: 'Prensa de piernas inclinada',
    principal: ['cuadriceps'], secundarios: ['gluteo', 'femoral'],
    pasos: [
      'Apoya la espalda y la cadera enteras y pon los pies a la anchura de los hombros.',
      'Quita los seguros con las piernas casi estiradas.',
      'Baja doblando las rodillas en la dirección de los pies, sin que la cadera se despegue.',
      'Empuja con todo el pie y no bloquees las rodillas arriba.',
    ],
  },
  'rotacion-externa': {
    gif: 'FWdVhcW', lados: 2, equipo: 'Polea a la altura del codo con un agarre individual',
    principal: ['manguito'], secundarios: ['hombroPost'],
    pasos: [
      'De lado a la polea, coge el agarre con la mano más lejana y dobla el codo a 90°.',
      'Pega el codo al costado.',
      'Gira el antebrazo hacia fuera sin despegar el codo.',
      'Vuelve despacio. Usa muy poco peso y para si hay dolor.',
    ],
  },
};
