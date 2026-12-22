import type { LegalDocuments } from './types';

/** The legal documents in Spanish. */
export const legalEs: LegalDocuments = {
	terms: {
		title: 'Términos y Condiciones',
		description: 'Las reglas que se aplican cuando visitas este sitio web, usas Templr o te unes a la lista de espera de la versión de pago hosteada.',
		updated: '2026-12-21',
		highlights: [
			{
				title: 'Solo self-hosted, por ahora',
				text: 'Hoy Templr está disponible únicamente como software que tú mismo ejecutas. La versión hosteada y sus planes de pago aún no están a la venta.',
			},
			{ title: 'Los precios son referenciales', text: 'Los precios de la landing page muestran lo que se espera que cuesten los planes de pago. No son una oferta y hoy no se cobra nada.' },
			{ title: 'Gratis para uso no comercial', text: 'La app tiene licencia PolyForm Noncommercial 1.0.0. El uso comercial requiere un plan de pago. Los SDK son MIT.' },
			{ title: 'Los pagos pasan por Mercado Pago', text: 'Cuando existan planes de pago, cada pago lo procesa Mercado Pago. Templr nunca ve ni guarda tu tarjeta.' },
		],
		sections: [
			{
				id: 'quienes-somos',
				title: 'Quiénes somos y qué es Templr',
				blocks: [
					{
						type: 'paragraph',
						text: 'Templr es un editor de plantillas de email construido sobre React Email. Es un proyecto independiente y personal, no una empresa. Lo crea y mantiene Sebastian Marat Urdanegui Bisalaya (“el autor”, “nosotros”), persona natural con sede en Perú. Este sitio web presenta el proyecto y su documentación.',
					},
					{
						type: 'paragraph',
						text: 'Templr no envía tus emails. Diseña y renderiza plantillas; tú las envías con el proveedor que elijas. Su mailing propio solo cubre los emails de la plataforma, como los códigos de inicio de sesión, las invitaciones y las notificaciones.',
					},
				],
			},
			{
				id: 'aceptacion',
				title: 'Aceptación de estos términos',
				blocks: [
					{
						type: 'paragraph',
						text: 'Al visitar este sitio web, crear una cuenta, unirte a la lista de espera o usar Templr, aceptas estos Términos y Condiciones y la Política de Privacidad. Si no estás de acuerdo, no los uses.',
					},
					{
						type: 'paragraph',
						text: 'Declaras que eres mayor de edad según la ley que te aplica (18 años en Perú) y que tienes capacidad para celebrar este acuerdo. Si actúas en nombre de una empresa u organización, declaras que estás autorizado para obligarla.',
					},
				],
			},
			{
				id: 'disponibilidad',
				title: 'Qué está disponible hoy',
				blocks: [
					{
						type: 'paragraph',
						text: 'Por ahora la única versión disponible de Templr es la self-hosted pública: descargas el código fuente, lo ejecutas en tu propia infraestructura y lo operas tú mismo.',
					},
					{
						type: 'paragraph',
						text: 'La versión hosteada (Templr Cloud) y sus planes de pago aún no están disponibles. Los precios que muestra la landing page son indicativos. Pueden cambiar antes del lanzamiento, no son una oferta de venta y no crean ninguna obligación para ninguna de las partes.',
					},
					{
						type: 'paragraph',
						text: 'Puedes unirte a una lista de espera para que te avisemos cuando se lance la versión hosteada. Unirte es gratis, no te compromete a comprar y puedes deshacerlo en cualquier momento.',
					},
					{ type: 'note', text: 'Hasta que se lance la versión hosteada, nada en este sitio web se cobra y no se recibe ningún pago.' },
				],
			},
			{
				id: 'licencia',
				title: 'La licencia del software',
				blocks: [
					{ type: 'paragraph', text: 'Templr es de código disponible (source-available). Lo que puedes hacer con el código lo define la licencia, no estos términos:' },
					{
						type: 'list',
						items: [
							'La app (todos los archivos del repositorio salvo los SDK) tiene licencia PolyForm Noncommercial 1.0.0. Puedes usarla, copiarla y modificarla con fines no comerciales: uso personal, investigación, proyectos por afición, y uso de organizaciones benéficas, instituciones educativas y organizaciones no comerciales similares.',
							'El uso comercial no está cubierto por esa licencia. Si quieres usar Templr para un negocio, para trabajo con clientes o para ofrecerlo como servicio, necesitas la oferta comercial de pago (Templr Cloud), cuando esté disponible, o un acuerdo escrito aparte con el autor.',
							'Los SDK (TypeScript, Python y Go, en la carpeta `sdks`) tienen licencia MIT, que también permite el uso comercial.',
							'Toda copia que compartas debe incluir el texto de la licencia y las líneas `Required Notice` que acompañan al software.',
						],
					},
					{ type: 'paragraph', text: 'El texto completo de la licencia está en el archivo LICENSE del repositorio. Si este resumen y la licencia difieren, prevalece la licencia.' },
				],
			},
			{
				id: 'incumplimiento-licencia',
				title: 'Qué pasa si incumples la licencia',
				blocks: [
					{
						type: 'paragraph',
						text: 'Usar Templr fuera de lo que permite la licencia, por ejemplo con fines comerciales sin un acuerdo comercial, es un incumplimiento de la licencia y una infracción de los derechos de autor del autor. Las consecuencias son:',
					},
					{
						type: 'list',
						items: [
							'El autor puede notificarte por escrito. Según la licencia, tus derechos solo pueden continuar si cumples por completo los términos y corriges las infracciones pasadas dentro de los 32 días siguientes a recibir la notificación. De lo contrario, todas tus licencias terminan de inmediato.',
							'Terminada la licencia, debes dejar de usar, copiar, modificar y distribuir el software, y borrar las copias que tengas.',
							'El autor puede reclamar la indemnización de daños y perjuicios y el cese de la infracción, y puede usar los recursos que la ley peruana y la de cualquier otra jurisdicción competente conceden al titular de los derechos, incluidos los de la Ley sobre el Derecho de Autor (Decreto Legislativo 822), las medidas cautelares y el resarcimiento de las pérdidas sufridas.',
							'Distribuir el software a terceros sin los avisos exigidos, o presentar la obra como propia, también es una infracción.',
						],
					},
					{ type: 'paragraph', text: 'Si no estás seguro de si tu uso es no comercial, consúltanos antes de empezar. Con gusto te ayudamos.' },
				],
			},
			{
				id: 'cuentas',
				title: 'Cuentas y uso aceptable',
				blocks: [
					{
						type: 'paragraph',
						text: 'Donde se ofrezca una cuenta, inicias sesión con un código por email o con Google. Eres responsable del acceso a tu email y de todo lo que se haga con tu cuenta y tus API keys. Mantén tus API keys en secreto y revoca las que puedan haberse filtrado.',
					},
					{ type: 'paragraph', text: 'Te comprometes a no:' },
					{
						type: 'list',
						items: [
							'usar Templr para infringir la ley, enviar spam o correo masivo no solicitado, o engañar o estafar a personas;',
							'intentar acceder a datos de otros usuarios o workspaces, ni eludir la seguridad, los límites de uso o los permisos;',
							'subir contenido que infrinja derechos de terceros, que sea malicioso o que no tengas permiso de compartir;',
							'sobrecargar, escanear o interferir con el servicio, ni aplicarle ingeniería inversa más allá de lo que permite la licencia;',
							'revender o sublicenciar el acceso al servicio sin un acuerdo escrito.',
						],
					},
				],
			},
			{
				id: 'tu-contenido',
				title: 'Tu contenido',
				blocks: [
					{
						type: 'paragraph',
						text: 'Tus plantillas, componentes, imágenes y el resto del contenido que creas siguen siendo tuyos. Nos concedes solo el permiso limitado necesario para almacenarlos, procesarlos y renderizarlos para prestarte el servicio.',
					},
					{
						type: 'paragraph',
						text: 'Eres responsable de tu contenido y de tener los derechos para usarlo, incluidos los emails que envíes con las plantillas y el cumplimiento de esos emails con las leyes contra el spam, de consentimiento y de protección de datos.',
					},
				],
			},
			{
				id: 'self-hosting',
				title: 'Si alojas Templr tú mismo',
				blocks: [
					{
						type: 'paragraph',
						text: 'Cuando ejecutas Templr en tu propia infraestructura, eres el operador de esa instancia. Eres responsable de su seguridad, copias de respaldo, actualizaciones, disponibilidad y cumplimiento legal, incluidos los deberes de protección de datos frente a las personas cuyos datos guardes en ella.',
					},
					{
						type: 'paragraph',
						text: 'El autor no recibe los datos de las instancias self-hosted ni tiene acceso a ellas. La política de privacidad de este sitio web no se aplica a tu instancia: debes publicar la tuya. Puedes apuntar el aviso legal del inicio de sesión de tu instancia a tus propias páginas.',
					},
				],
			},
			{
				id: 'pagos',
				title: 'Planes de pago y pagos',
				blocks: [
					{
						type: 'paragraph',
						text: 'Esta sección se aplica cuando los planes de pago estén a la venta. Todos los pagos los procesa Mercado Pago, bajo su propio sistema de seguridad y sus propios términos. Templr no recibe, ve ni guarda el número de tu tarjeta ni otras credenciales de pago; solo recibe el resultado del pago y su identificador.',
					},
					{
						type: 'paragraph',
						text: 'Antes de pagar verás el plan, el precio, la moneda, el periodo de facturación y los impuestos. Los precios pueden cambiar en periodos futuros con aviso previo. La cancelación, los reembolsos y el derecho de arrepentimiento seguirán la ley peruana de protección al consumidor (Ley 29571) y se explicarán al pagar.',
					},
				],
			},
			{
				id: 'terceros',
				title: 'Servicios de terceros',
				blocks: [
					{
						type: 'paragraph',
						text: 'Templr funciona con servicios que tú eliges o que lo respaldan, como Google para iniciar sesión, tu proveedor de correo, un bucket compatible con S3 para las imágenes y Mercado Pago para los pagos. Esos servicios tienen sus propios términos y políticas de privacidad, y no somos responsables de ellos.',
					},
					{
						type: 'paragraph',
						text: 'Si aceptas las cookies de analítica, este sitio web también usa Google Tag Manager y Google Analytics para medir cómo se usa. Están desactivados hasta que los aceptes, y puedes cambiar tu elección en cualquier momento desde el pie de página. La sección Cookies de la Política de Privacidad explica qué hacen.',
					},
				],
			},
			{
				id: 'propiedad-intelectual',
				title: 'Propiedad intelectual',
				blocks: [
					{
						type: 'paragraph',
						text: 'El nombre Templr, su logo, el diseño de este sitio web y la documentación pertenecen al autor, salvo que la licencia del repositorio diga otra cosa. Estos términos no te dan ningún derecho sobre ellos más allá de lo que concede la licencia.',
					},
				],
			},
			{
				id: 'garantia',
				title: 'Sin garantía',
				blocks: [
					{
						type: 'paragraph',
						text: 'Templr se ofrece “tal cual” y “según disponibilidad”, sin garantías de ningún tipo, expresas o implícitas, en la medida en que la ley lo permita. No prometemos que funcione sin interrupciones, que esté libre de errores o que sirva para un fin concreto, ni que los emails que renderices se vean igual en todos los clientes de correo.',
					},
				],
			},
			{
				id: 'responsabilidad',
				title: 'Limitación de responsabilidad',
				blocks: [
					{
						type: 'paragraph',
						text: 'En la medida en que la ley lo permita, el autor no responde por daños indirectos o consecuenciales, lucro cesante, pérdida de datos o interrupción del negocio derivados del uso de Templr o de la imposibilidad de usarlo.',
					},
					{
						type: 'paragraph',
						text: 'Nada de estos términos excluye ni limita la responsabilidad que no pueda excluirse según la ley peruana, como la derivada del dolo o la culpa inexcusable, ni los derechos que la ley otorga a los consumidores.',
					},
				],
			},
			{
				id: 'terminacion',
				title: 'Suspensión y terminación',
				blocks: [
					{
						type: 'paragraph',
						text: 'Puedes dejar de usar Templr y borrar tu cuenta en cualquier momento. Podemos suspender o terminar el acceso al servicio hosteado si incumples estos términos o la ley, o si es necesario para proteger el servicio y a otros usuarios, y te diremos el motivo siempre que sea posible. Las secciones que por su naturaleza deban sobrevivir, como la licencia, la propiedad intelectual y la responsabilidad, siguen vigentes.',
					},
				],
			},
			{
				id: 'cambios',
				title: 'Cambios en estos términos',
				blocks: [
					{
						type: 'paragraph',
						text: 'Podemos actualizar estos términos, por ejemplo cuando se lance la versión hosteada. La fecha de arriba indica la última actualización. Si el cambio es importante, lo anunciaremos en este sitio web y, si tenemos tu email, por email antes de que se aplique. Usar Templr después del cambio significa que lo aceptas.',
					},
				],
			},
			{
				id: 'ley-aplicable',
				title: 'Ley aplicable y controversias',
				blocks: [
					{
						type: 'paragraph',
						text: 'Estos términos se rigen por las leyes de la República del Perú. Preferimos resolver cualquier controversia hablando primero: escríbenos y buscaremos un acuerdo.',
					},
					{
						type: 'paragraph',
						text: 'Si no es posible, son competentes los jueces y tribunales de la ciudad de Lima, Perú, sin perjuicio de los derechos que la ley otorga a los consumidores de acudir a sus propios tribunales o al INDECOPI, la autoridad peruana de protección al consumidor.',
					},
				],
			},
			{
				id: 'contacto',
				title: 'Contacto',
				blocks: [
					{
						type: 'paragraph',
						text: 'Para cualquier duda sobre estos términos, escribe al autor, Sebastian Marat Urdanegui Bisalaya, a sebasurdanegui@gmail.com (sitio web: https://sebastianurdanegui.com) o abre una conversación en el repositorio del proyecto en GitHub. Para reportes de seguridad, sigue la Política de Seguridad del repositorio.',
					},
				],
			},
		],
	},
	privacy: {
		title: 'Política de Privacidad',
		description: 'Qué datos personales tratan este sitio web y Templr, para qué, quién los ve y cómo puedes controlarlos, según la ley peruana.',
		updated: '2026-12-21',
		highlights: [
			{
				title: 'Recopilamos poco',
				text: 'En este sitio web usamos una cookie de idioma y, solo si aceptas, Google Analytics para medir cómo se usa la página. No vendemos tus datos ni usamos rastreadores de publicidad.',
			},
			{ title: 'Tu instancia, tus datos', text: 'Si alojas Templr tú mismo, tus datos se quedan en tus servidores. El autor no los recibe.' },
			{ title: 'Las tarjetas no llegan a nosotros', text: 'Los pagos los procesa Mercado Pago. Nunca vemos ni guardamos los datos de tu tarjeta.' },
			{ title: 'Tú tienes el control', text: 'Puedes acceder, rectificar, actualizar o eliminar tus datos y retirar tu consentimiento, según la Ley 29733 del Perú.' },
		],
		sections: [
			{
				id: 'responsable',
				title: 'Quién es responsable de tus datos',
				blocks: [
					{
						type: 'paragraph',
						text: 'El responsable del tratamiento de los datos personales descritos aquí es Sebastian Marat Urdanegui Bisalaya (“el autor”, “nosotros”), desde Perú, de acuerdo con la Ley de Protección de Datos Personales (Ley 29733) y su reglamento.',
					},
					{ type: 'paragraph', text: 'Puedes contactarnos en sebasurdanegui@gmail.com o por https://sebastianurdanegui.com.' },
				],
			},
			{
				id: 'alcance',
				title: 'Qué cubre esta política',
				blocks: [
					{
						type: 'paragraph',
						text: 'Esta política cubre este sitio web, la lista de espera y la versión hosteada de Templr cuando esté disponible. No cubre las instancias self-hosted: quien ejecuta una instancia es el responsable de los datos que guarda y debe publicar su propia política.',
					},
				],
			},
			{
				id: 'datos',
				title: 'Los datos que tratamos',
				blocks: [
					{ type: 'paragraph', text: 'Según lo que hagas, podemos tratar:' },
					{
						type: 'list',
						items: [
							'Sitio web: tu idioma preferido, guardado en una cookie para que la página se abra en él, los datos técnicos que registra cualquier servidor web, como la dirección IP, el navegador y la fecha de la solicitud, y, solo si aceptas las cookies de analítica, los datos que Google Analytics recopila sobre cómo usas la landing page (ver Cookies).',
							'Lista de espera: el email que nos das para avisarte cuando se lance la versión hosteada, tu nombre si lo escribes, el idioma de la página y la fecha en que te apuntaste. Se guardan en una hoja de cálculo privada de Google Sheets.',
							'Cuenta: tu email, tu nombre y tu foto de perfil cuando inicias sesión con Google, y los códigos de inicio de sesión que te enviamos. No usamos contraseñas.',
							'Sesiones y seguridad: la dirección IP y el navegador de tus sesiones, y un registro de auditoría de las acciones hechas en un workspace (quién hizo qué y cuándo).',
							'El contenido de tu workspace: plantillas, componentes, brand kits, imágenes, variables y los miembros y roles del workspace.',
							'API keys: solo se guarda un hash de cada key, nunca la key en sí, junto con su alcance y su vencimiento.',
							'Pagos: cuando existan planes de pago, el plan, el monto, el estado y el identificador del pago que nos da Mercado Pago. No recibimos los datos de tu tarjeta.',
						],
					},
				],
			},
			{
				id: 'finalidades',
				title: 'Para qué los usamos',
				blocks: [
					{ type: 'paragraph', text: 'Usamos los datos personales solo para estas finalidades, y no para otras incompatibles con ellas:' },
					{
						type: 'list',
						items: [
							'prestar el servicio: iniciar tu sesión, ejecutar los workspaces, guardar y renderizar tus plantillas;',
							'enviar los emails de la plataforma: códigos de inicio de sesión, invitaciones y notificaciones de seguridad;',
							'avisarte del lanzamiento de la versión hosteada, si te uniste a la lista de espera;',
							'mantener el servicio seguro, prevenir abusos y corregir errores;',
							'procesar pagos y cumplir nuestras obligaciones legales, cuando los planes estén a la venta;',
							'responder tus solicitudes y cumplir nuestras obligaciones legales.',
						],
					},
					{
						type: 'paragraph',
						text: 'Nos basamos en tu consentimiento, en la necesidad de ejecutar el acuerdo que pides y en los deberes que la ley nos impone. Cuando nos basamos en tu consentimiento, puedes retirarlo en cualquier momento.',
					},
				],
			},
			{
				id: 'principios',
				title: 'Principios que seguimos',
				blocks: [
					{
						type: 'paragraph',
						text: 'Seguimos los principios de la Ley 29733: legalidad, consentimiento, finalidad, proporcionalidad, calidad, seguridad, disposición de recurso y nivel de protección adecuado. Recopilamos solo lo que necesitamos, lo mantenemos exacto y lo protegemos.',
					},
				],
			},
			{
				id: 'pagos',
				title: 'Pagos y Mercado Pago',
				blocks: [
					{
						type: 'paragraph',
						text: 'Todo el procesamiento de pagos lo hace Mercado Pago, bajo su propio sistema de seguridad y su propia política de privacidad. Cuando pagas, ingresas los datos de tu tarjeta o cuenta directamente en el entorno seguro de Mercado Pago, no en Templr.',
					},
					{
						type: 'note',
						text: 'Templr nunca recibe, ve ni guarda números de tarjeta, códigos de seguridad ni otras credenciales de pago. Solo recibimos el estado y el identificador del pago, para activar tu plan.',
					},
				],
			},
			{
				id: 'comparticion',
				title: 'Con quién los compartimos',
				blocks: [
					{
						type: 'paragraph',
						text: 'No vendemos tus datos personales. Los compartimos solo con proveedores que nos ayudan a operar el servicio, bajo sus propios términos y solo para lo necesario:',
					},
					{
						type: 'list',
						items: [
							'Google, que almacena la lista de espera en una hoja privada de Google Sheets por encargo nuestro.',
							'Google, si eliges iniciar sesión con él, y Google Analytics y Google Tag Manager, solo si aceptas las cookies de analítica en el sitio web.',
							'Mercado Pago, para procesar los pagos.',
							'El proveedor de correo que envía los emails de la plataforma.',
							'Los proveedores de hosting, base de datos y almacenamiento donde corre el servicio.',
							'Las autoridades, cuando la ley lo exija o se reciba una orden válida.',
						],
					},
				],
			},
			{
				id: 'transferencias',
				title: 'Transferencias internacionales',
				blocks: [
					{
						type: 'paragraph',
						text: 'Algunos de nuestros proveedores pueden tratar datos en otros países. Cuando ocurra, nos aseguramos de que el destino ofrezca un nivel de protección adecuado o de que la transferencia esté amparada por las garantías que exige la ley peruana.',
					},
				],
			},
			{
				id: 'conservacion',
				title: 'Cuánto tiempo los conservamos',
				blocks: [
					{
						type: 'paragraph',
						text: 'Conservamos los datos personales mientras tu cuenta esté activa o dure la finalidad que los justificó. Los emails de la lista de espera se conservan hasta que se envíe el aviso de lanzamiento o pidas que te quitemos. Los eventos de auditoría se conservan durante el periodo que corresponda al plan. Cuando borras contenido o tu cuenta, deja de ser visible y lo eliminamos de nuestros sistemas en un plazo razonable, salvo lo que debamos conservar por ley.',
					},
				],
			},
			{
				id: 'seguridad',
				title: 'Cómo los protegemos',
				blocks: [
					{
						type: 'paragraph',
						text: 'Aplicamos medidas técnicas y organizativas para proteger tus datos: conexiones cifradas, API keys con hash, inicio de sesión sin contraseñas, control de acceso por workspace y rol, y un registro de auditoría. Ningún sistema es totalmente seguro, así que también te pedimos proteger tu cuenta de email y tus API keys. Si detectamos una brecha que afecte tus derechos, te lo diremos a ti y a la autoridad como exige la ley.',
					},
				],
			},
			{
				id: 'cookies',
				title: 'Cookies',
				blocks: [
					{
						type: 'paragraph',
						text: 'Usamos dos tipos de cookies. Las necesarias están siempre activas: una que recuerda tu idioma, la cookie de sesión que te mantiene conectado y la que recuerda tu elección sobre las cookies. Las cookies de analítica están desactivadas hasta que las aceptes.',
					},
					{
						type: 'paragraph',
						text: 'Las cookies de analítica existen solo en la landing page y en estas páginas legales, nunca en la app ni en la documentación. Si las aceptas, cargamos Google Tag Manager y Google Analytics (Google LLC) para contar visitas y ver qué secciones se miran y qué botones se pulsan, y así mejorar la página. No enviamos a Google tu nombre, tu email ni datos de tu cuenta. Google puede crear sus propias cookies, como `_ga`, y recibe datos técnicos como tu dirección IP y tu navegador; esos datos pueden tratarse en otros países, como se explica en Transferencias internacionales. Consulta la política de privacidad de Google en policies.google.com/privacy.',
					},
					{
						type: 'paragraph',
						text: 'Te pedimos el consentimiento con un aviso en la esquina inferior izquierda de la página. Puedes aceptar todas, rechazar todas o elegir en Preferencias. Tu elección se guarda en tu navegador, no en nuestros servidores. Puedes cambiarla en cualquier momento con el enlace «Preferencias de cookies» del pie de página, y retirarla con la misma facilidad con que la diste. También puedes borrar o bloquear las cookies en tu navegador; si bloqueas las necesarias, algunas partes del servicio pueden no funcionar.',
					},
				],
			},
			{
				id: 'derechos',
				title: 'Tus derechos',
				blocks: [
					{ type: 'paragraph', text: 'Según la Ley 29733 y su reglamento tienes derecho a:' },
					{
						type: 'list',
						items: [
							'ser informado sobre cómo se tratan tus datos;',
							'acceder a los datos que tenemos sobre ti;',
							'actualizarlos, incluirlos y rectificarlos cuando sean inexactos o estén incompletos;',
							'suprimirlos (cancelación) cuando ya no sean necesarios o cuando retires tu consentimiento;',
							'oponerte a su tratamiento por motivos legítimos;',
							'retirar tu consentimiento en cualquier momento, sin efecto retroactivo.',
						],
					},
					{
						type: 'paragraph',
						text: 'Para ejercerlos, escríbenos a sebasurdanegui@gmail.com e indícanos qué pides y cómo identificarte. Respondemos dentro de los plazos que fija la ley peruana. Ejercer tus derechos es gratis.',
					},
				],
			},
			{
				id: 'reclamos',
				title: 'Si no estás conforme',
				blocks: [
					{
						type: 'paragraph',
						text: 'Si crees que no respetamos tus derechos, puedes presentar un reclamo ante la Autoridad Nacional de Protección de Datos Personales, parte del Ministerio de Justicia y Derechos Humanos del Perú. Agradeceríamos la oportunidad de resolverlo primero contigo.',
					},
				],
			},
			{
				id: 'menores',
				title: 'Menores de edad',
				blocks: [
					{
						type: 'paragraph',
						text: 'Templr no está pensado para menores de 18 años. No recopilamos sus datos a sabiendas. Si crees que un menor nos dio sus datos, avísanos y los eliminaremos.',
					},
				],
			},
			{
				id: 'cambios',
				title: 'Cambios en esta política',
				blocks: [
					{
						type: 'paragraph',
						text: 'Podemos actualizar esta política, por ejemplo cuando se lance la versión hosteada o cambie la ley. La fecha de arriba indica la última actualización. Si el cambio es importante, lo anunciaremos en este sitio web y, si tenemos tu email, por email.',
					},
				],
			},
			{
				id: 'contacto',
				title: 'Contacto',
				blocks: [
					{
						type: 'paragraph',
						text: 'Para cualquier duda sobre esta política o tus datos, escribe al autor, Sebastian Marat Urdanegui Bisalaya, a sebasurdanegui@gmail.com (sitio web: https://sebastianurdanegui.com).',
					},
				],
			},
		],
	},
};
