//canvas
let player1Name = 'Player 1';
let player2Name = 'Player 2';
let nameStage = 1; // 1 = player1, 2 = player2

const mainMenu = document.getElementById("mainMenu");
const nameInput = document.getElementById("nameInput");
const playerNameField = document.getElementById("playerNameField");
const namePrompt = document.getElementById("namePrompt");
const submitName = document.getElementById("submitName");

document.getElementById("playBtn").addEventListener("click", () => {
    mainMenu.style.display = "none";
    nameInput.style.display = "flex";
    namePrompt.textContent = "Enter Player 1 Name:";
    playerNameField.value = "";
    nameStage = 1;
});

submitName.addEventListener("click", () => {
    const name = playerNameField.value.trim();
    if (!name) return;

    if (nameStage === 1) {
        player1Name = name;
        nameStage = 2;
        namePrompt.textContent = "Enter Player 2 Name:";
        playerNameField.value = "";
    } else {
        player2Name = name;
        nameInput.style.display = "none";

        // You can now use player1Name and player2Name in the game
        console.log(`Player 1: ${player1Name}`);
        console.log(`Player 2: ${player2Name}`);

        // Start the game or unpause it
        gameStarted = true; // You can define this flag to control game start
        decreaseTimer();

    }
});

document.getElementById("instructionsBtn").addEventListener("click", () => {
    alert("Player 1: Use W A D to move, X to attack\nPlayer 2: Use the arrow keys to move, M to attack");
});

document.getElementById("exitBtn").addEventListener("click", () => {
    window.close(); // Will not work on most browsers unless opened with JS
    alert("Exiting not supported in browser. Just close the tab.");
});

const canvas= document.querySelector("canvas");
const c =  canvas.getContext("2d");


canvas.width = 1024
canvas.height = 576


// filling the canvas

c.fillRect(0,0,canvas.width,canvas.height)


const gravity= 0.4;
const backgroundImage = new Sprite({
    position : {
        x : 0 ,
        y : 0
    },
    imageSrc: './game/newback.jpg',
    scale : 0.67
})




            
            
              //the player sprite
const player = new Fighter({
    position:{
    x:200,
    y:0
},
   velocity:{
    x:0,
    y:0
   },
   color:"red",

   imageSrc : './game/assets/characters/Spritesheets/Brawler Girl/idle.png',
   framesMax : 4,
   scale : 4,
   offset : {
    x:30,
    y:120
    },

   sprites : {
    idle: {
        imageSrc : './game/assets/characters/Spritesheets/Brawler Girl/idle.png',
        framesMax : 4
    },
    walk:{
        imageSrc : './game/assets/characters/Spritesheets/Brawler Girl/walk.png',
        framesMax : 10,
        offset:{x:100,
                y:80
        },

        image:new Image()
    },
    jump :{
        imageSrc : './game/assets/characters/Spritesheets/Brawler Girl/jump.png',
        framesMax : 4,
        image:new Image()
    },
    
    punch:{
        imageSrc : './game/assets/characters/Spritesheets/Brawler Girl/dive_kick.png',
        framesMax : 5
    }, 
    
    hurt:{
        imageSrc : './game/assets/characters/Spritesheets/Brawler Girl/hurt.png',
        framesMax : 2
    }
 
   }
   
});

//the enemy sprite




const enemy = new Fighter({
    position:{
    x:600,
    y:0
},
   velocity:{ 
    x:0,
    y:0
   },
   color:"green",
   imageSrc : './game/assets/characters/Spritesheets/Enemy Punk/idle.png',
   framesMax : 4,
   scale : 4,
   offset : {
   x:30,
   y:120
   },
   sprites : {
    idle: {
        imageSrc : './game/assets/characters/Spritesheets/Enemy Punk/idle.png',
        framesMax : 4
    },
    walk:{
        imageSrc : './game/assets/characters/Spritesheets/Enemy Punk/walk.png',
        framesMax : 4,
        image:new Image()
    },

    punch:{
        imageSrc : './game/assets/characters/Spritesheets/Enemy Punk/punch.png',
        framesMax : 3.1,
        
    },  
    hurt:{
        imageSrc : './game/assets/characters/Spritesheets/Enemy Punk/hurt.png',
        framesMax : 4
    }
    
   }
});

const keys = {
    a : {
        pressed : false
    },

    d : {
        pressed : false 
    },
    w : {
        pressed : false 
    },
    ArrowRight :{
        pressed : false
    },
    ArrowLeft :{
        pressed : false
    },
    ArrowUp :{
        pressed : false
    }

}
function rectangularCollision({rectangle1,rectangle2}){
    return(rectangle1.attackBox.position.x + rectangle1.attackBox.width  +1 >= rectangle2.position.x
        && rectangle1.attackBox.position.x <= rectangle2.position.x + rectangle2.width 
        && rectangle1.attackBox.position.y + rectangle1.attackBox.height >= rectangle2.position.y 
        && rectangle1.attackBox.position.y <= rectangle2.position.y + rectangle2.height)
}
let lastKey ;
let gameOver = false;
let timer = 60;
let timerid
//winner declaration
function determineWinner({player,enemy,timerid}){
    clearTimeout(timerid)
    gameOver = true;
    document.querySelector("#displayText").style.display='flex'
    if (player.health === enemy.health) {
        document.querySelector("#displayText").innerHTML = "TIE!!!";
    } else if (player.health > enemy.health) {
        document.querySelector("#displayText").innerHTML = `${player1Name.toUpperCase()} WON!!`;
    } else {
        document.querySelector("#displayText").innerHTML = `${player2Name.toUpperCase()} WON!!`;
    }


}
//time and score declaration

function decreaseTimer(){
    timerid = setTimeout(decreaseTimer,1000)
    
    if(timer>0){ timer--;
    document.querySelector("#timer").innerHTML=timer;
    
    }
    if(timer===0){
        
        determineWinner({player,enemy,timerid})

}    

    
    }







     //animation loops (gravity)

    function animate(){

        if (gameOver) {
            
            backgroundImage.draw();
            
            player.isattacking = false;
            enemy.isattacking = false;
    
            player.draw();
            enemy.draw();
    
            return;
        }

    window.requestAnimationFrame(animate)
    c.fillStyle="black"
    c.fillRect(0,0,canvas.width,canvas.height);
    
    backgroundImage.update();
    c.fillStyle='rgba(255,255,255,0.16)'    
    c.fillRect(0,0,canvas.width,canvas.height)
    player.update();
    enemy.update();
    
    player.velocity.x=0
    enemy.velocity.x=0 

        
    

    
    
    if(keys.a.pressed && player.lastKey==='a'){
        player.velocity.x=-5
        player.switchSprites('walk')
    }
    else if(keys.d.pressed && player.lastKey === 'd'){
        player.velocity.x=5
        player.switchSprites('walk')
    }
    else if (keys.w.pressed && player.lastKey === 'w')
        player.velocity.y=-7
    else{
        player.switchSprites('idle')
    }
    if( player.velocity.y < 0 ){
        player.switchSprites('jump')

    }




   
    

    if(keys.ArrowRight.pressed && enemy.lastKey==='ArrowRight'){
        enemy.velocity.x=5
        enemy.switchSprites('walk')
    }
    else if(keys.ArrowLeft.pressed && enemy.lastKey === 'ArrowLeft'){
        enemy.velocity.x=-5
        enemy.switchSprites('walk')
    }
    else if (keys.ArrowUp.pressed && enemy.lastKey === 'ArrowUp')
        enemy.velocity.y=-7
    
    else{
        enemy.switchSprites('idle')
    }
  
    


    if( rectangularCollision({
            rectangle1:enemy,
            rectangle2:player
    }) && enemy.isattacking)
            {   
                player.takeHit()
                enemy.isattacking=false;
                
                gsap.to('#playerHealth',{
                    width : player.health + '%'
                }

                )
                
               
            }


    if( rectangularCollision({
                rectangle1:player,
                rectangle2:enemy
        }) && player.isattacking)
                {   
                    enemy.takeHit()
                    player.isattacking=false;
                    
                    
                    gsap.to('#enemyHealth',{
                        width : enemy.health + '%'
                    }
    
                    )
                    
                }
    if(enemy.health<=0  || player.health <= 0){
            determineWinner({player,enemy,timerid})
            
        }
        
}
animate();//creating an infinite loop

//event listeners sprite movements




// player 1
window.addEventListener('keydown', (event) => {
    switch(event.key){
        case 'd':
            
            keys.d.pressed= true
            player.lastKey='d'
            
            break;
        case 'a':
            keys.a.pressed= true
            player.lastKey='a'
            break;

        case 'w':
            keys.w.pressed = true
            player.lastKey = 'w'
            break;
        case 'x':
            player.attack()
            break;
        
    }
    console.log(event.key);
})

window.addEventListener('keyup', (event) => {
    switch(event.key){
        case 'd':
            keys.d.pressed= false
             break;
        case 'a':
            keys.a.pressed = false
            break;
        case 'w' :
            keys.w.pressed = false
    }

    console.log(event.key);
})




// player 2 or enemy
window.addEventListener('keydown', (event) => {
    switch(event.key){
        case 'ArrowRight':
            
            keys.ArrowRight.pressed= true
            enemy.lastKey='ArrowRight'
            
            break;
        case 'ArrowLeft':
            keys.ArrowLeft.pressed= true
            enemy.lastKey='ArrowLeft'
            break;

        case 'ArrowUp':
            keys.ArrowUp.pressed = true
            enemy.lastKey = 'ArrowUp'
            break;

            case "m":
             enemy.attack()
                break;
    }
    console.log(event.key);
})

window.addEventListener('keyup', (event) => {
    switch(event.key){
        case 'ArrowRight':
            keys.ArrowRight.pressed= false
             break;
        case 'ArrowLeft':
            keys.ArrowLeft.pressed = false
            break;
        case 'ArrowUp' :
            keys.ArrowUp.pressed = false
    }

    console.log(event.key);
})

//attacks


