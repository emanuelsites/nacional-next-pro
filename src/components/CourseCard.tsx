import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Clock, MapPin } from 'lucide-react';
import { motion } from 'framer-motion';
import { Course } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import EnrollmentModal from './EnrollmentModal';
import EditableCourseField from './visual-editor/EditableCourseField';
import { useVisualEditor } from '@/contexts/VisualEditorContext';
import { useAuth } from '@/contexts/AuthContext';
import { getCourseSchedule } from '@/lib/courseSchedule';

interface CourseCardProps {
  course: Course;
  index?: number;
}

export default function CourseCard({ course, index = 0 }: CourseCardProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const { isEditing } = useVisualEditor();
  const { isAdmin } = useAuth();
  const canEdit = isEditing && isAdmin;
  const schedule = getCourseSchedule(course.location, course.course_date);

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: index * 0.1 }}
        viewport={{ once: true }}
        className="group bg-card rounded-2xl overflow-hidden shadow-card card-hover border border-border"
      >
        <Link to={`/curso/${course.slug}`} className="relative h-48 overflow-hidden block">
          <img
            src={course.image_url || 'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?w=800&q=80'}
            alt={course.title}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-foreground/60 to-transparent" />
          
          <div className="absolute top-3 left-3 right-3 flex flex-wrap items-start gap-2">
            <Badge className={`${
              course.modality === 'Online' 
                ? 'bg-accent text-accent-foreground' 
                : course.modality === 'Presencial'
                ? 'bg-primary text-primary-foreground'
                : 'bg-secondary text-secondary-foreground'
            }`}>
              {course.modality}
            </Badge>
            {course.featured && (
              <Badge className="bg-destructive text-destructive-foreground">
                Destaque
              </Badge>
            )}
          </div>
        </Link>

        <div className="p-5 space-y-3">
          <p className="text-xs text-primary font-medium uppercase tracking-wide">
            {canEdit ? (
              <EditableCourseField
                courseId={course.id}
                field="category"
                currentValue={course.category}
                as="span"
                className="text-xs text-primary font-medium uppercase tracking-wide"
              />
            ) : (
              course.category
            )}
          </p>
          
          {canEdit ? (
            <EditableCourseField
              courseId={course.id}
              field="title"
              currentValue={course.title}
              as="h3"
              className="font-semibold text-card-foreground line-clamp-2"
            />
          ) : (
            <Link to={`/curso/${course.slug}`}>
              <h3 className="font-semibold text-card-foreground line-clamp-2 group-hover:text-primary transition-colors hover:underline cursor-pointer">
                {course.title}
              </h3>
            </Link>
          )}

          <div className="rounded-xl bg-muted/60 border border-border/70 p-3 space-y-2 text-xs">
            <div className="flex items-start gap-2 text-foreground">
              <CalendarDays className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">Data</span>
                <span className="font-semibold break-words">{schedule[0].date}</span>
              </div>
            </div>
            <div className="flex items-start gap-2 text-foreground">
              <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" />
              <div className="min-w-0">
                <span className="block text-[10px] uppercase tracking-wide text-muted-foreground">Local</span>
                <span className="font-semibold break-words">{schedule[0].location}</span>
              </div>
            </div>
            {schedule.length > 1 && <span className="block text-[11px] text-primary font-medium">+{schedule.length - 1} turma(s) cadastrada(s)</span>}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground pt-1">
            <div className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" />
              {canEdit ? (
                <EditableCourseField
                  courseId={course.id}
                  field="duration"
                  currentValue={course.duration || ''}
                  as="span"
                  className="text-xs"
                />
              ) : (
                <span>{course.duration || 'Carga horária a informar'}</span>
              )}
            </div>
            <span aria-hidden="true">•</span>
            <span>{course.modality}</span>
          </div>

          <div className="flex gap-2 mt-2">
            <Link to={`/curso/${course.slug}`} className="flex-1">
              <Button variant="outline" size="sm" className="w-full">
                Ver Detalhes
              </Button>
            </Link>
            <Button 
              variant="hero" 
              size="sm" 
              className="flex-1"
              onClick={() => setIsModalOpen(true)}
            >
              Inscreva-se
            </Button>
          </div>
        </div>
      </motion.div>

      <EnrollmentModal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        course={course} 
      />
    </>
  );
}
